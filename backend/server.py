from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, Depends
from fastapi.responses import JSONResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone, timedelta
import httpx
import re
import asyncio

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Emergent LLM Key
EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY')

# Create the main app
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# ==================== MODELS ====================

class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None
    gmail_token: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class UserSession(BaseModel):
    model_config = ConfigDict(extra="ignore")
    session_id: str
    user_id: str
    session_token: str
    expires_at: datetime
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class CryptoEmail(BaseModel):
    model_config = ConfigDict(extra="ignore")
    email_id: str
    user_id: str
    gmail_message_id: str
    subject: str
    sender: str
    sender_email: str
    date: datetime
    snippet: str
    body_preview: Optional[str] = None
    category: str  # mining, nft, exchange, wallet, other
    platform: Optional[str] = None
    ai_summary: Optional[str] = None
    extracted_data: Optional[Dict[str, Any]] = None
    scanned_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class ScanStatus(BaseModel):
    model_config = ConfigDict(extra="ignore")
    scan_id: str
    user_id: str
    status: str  # pending, scanning, completed, failed
    total_emails: int = 0
    processed_emails: int = 0
    crypto_emails_found: int = 0
    started_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    completed_at: Optional[datetime] = None

# ==================== CRYPTO PATTERNS ====================

CRYPTO_PATTERNS = {
    'mining': {
        'platforms': ['nicehash', 'genesis mining', 'minergate', 'slushpool', 'f2pool', 'antpool', 'poolin', 'btc.com', 'viabtc', 'foundry', 'luxor', 'compass mining', 'riot', 'marathon', 'hive os', 'hiveon', 'ethermine', 'flexpool'],
        'keywords': ['mining', 'hashrate', 'miner', 'hash power', 'mining pool', 'mining rewards', 'mining payout', 'btc mining', 'bitcoin mining', 'asic', 'gpu mining']
    },
    'nft': {
        'platforms': ['opensea', 'rarible', 'foundation', 'superrare', 'nifty gateway', 'blur', 'magic eden', 'looksrare', 'x2y2', 'mintable', 'zora', 'async art', 'known origin', 'makersplace', 'objkt'],
        'keywords': ['nft', 'non-fungible', 'collectible', 'mint', 'minted', 'erc-721', 'erc-1155', 'digital art', 'crypto art', 'pfp', 'airdrop']
    },
    'exchange': {
        'platforms': ['coinbase', 'binance', 'kraken', 'gemini', 'ftx', 'kucoin', 'huobi', 'okx', 'bybit', 'bitfinex', 'bitstamp', 'crypto.com', 'robinhood crypto', 'uphold', 'blockfi', 'celsius', 'nexo', 'voyager', 'webull'],
        'keywords': ['exchange', 'trading', 'deposit', 'withdrawal', 'order filled', 'buy order', 'sell order', 'trading account', 'crypto purchase', 'spot trading']
    },
    'wallet': {
        'platforms': ['ledger', 'trezor', 'metamask', 'trust wallet', 'coinbase wallet', 'exodus', 'atomic wallet', 'electrum', 'myetherwallet', 'phantom', 'rainbow wallet', 'argent', 'gnosis safe', 'hardware wallet'],
        'keywords': ['wallet', 'private key', 'seed phrase', 'recovery phrase', 'cold storage', 'hot wallet', 'custody', 'self custody']
    }
}

BITCOIN_KEYWORDS = ['bitcoin', 'btc', 'satoshi', 'sats', 'lightning network', 'blockchain', 'crypto', 'cryptocurrency', 'ethereum', 'eth', 'defi', 'web3']

def categorize_email(subject: str, sender: str, body: str = "") -> tuple[str, Optional[str]]:
    """Categorize email and identify platform"""
    text = f"{subject} {sender} {body}".lower()
    
    for category, data in CRYPTO_PATTERNS.items():
        for platform in data['platforms']:
            if platform.lower() in text:
                return category, platform.title()
        for keyword in data['keywords']:
            if keyword.lower() in text:
                return category, None
    
    # Check for general crypto keywords
    for keyword in BITCOIN_KEYWORDS:
        if keyword.lower() in text:
            return 'other', None
    
    return 'other', None

def is_crypto_related(subject: str, sender: str, body: str = "") -> bool:
    """Check if email is crypto-related"""
    text = f"{subject} {sender} {body}".lower()
    
    # Check all patterns
    for category, data in CRYPTO_PATTERNS.items():
        for platform in data['platforms']:
            if platform.lower() in text:
                return True
        for keyword in data['keywords']:
            if keyword.lower() in text:
                return True
    
    # Check general crypto keywords
    for keyword in BITCOIN_KEYWORDS:
        if keyword.lower() in text:
            return True
    
    return False

# ==================== AUTH HELPERS ====================

async def get_current_user(request: Request) -> User:
    """Get current authenticated user from session token"""
    session_token = request.cookies.get("session_token")
    
    if not session_token:
        auth_header = request.headers.get("Authorization")
        if auth_header and auth_header.startswith("Bearer "):
            session_token = auth_header.split(" ")[1]
    
    if not session_token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    session_doc = await db.user_sessions.find_one(
        {"session_token": session_token},
        {"_id": 0}
    )
    
    if not session_doc:
        raise HTTPException(status_code=401, detail="Invalid session")
    
    expires_at = session_doc["expires_at"]
    if isinstance(expires_at, str):
        expires_at = datetime.fromisoformat(expires_at)
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=401, detail="Session expired")
    
    user_doc = await db.users.find_one(
        {"user_id": session_doc["user_id"]},
        {"_id": 0}
    )
    
    if not user_doc:
        raise HTTPException(status_code=401, detail="User not found")
    
    return User(**user_doc)

# ==================== AUTH ENDPOINTS ====================

@api_router.post("/auth/session")
async def create_session(request: Request, response: Response):
    """Exchange session_id for session_token"""
    data = await request.json()
    session_id = data.get("session_id")
    
    if not session_id:
        raise HTTPException(status_code=400, detail="session_id required")
    
    # Call Emergent auth to get user data
    async with httpx.AsyncClient() as client_http:
        auth_response = await client_http.get(
            "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
            headers={"X-Session-ID": session_id}
        )
        
        if auth_response.status_code != 200:
            raise HTTPException(status_code=401, detail="Invalid session_id")
        
        auth_data = auth_response.json()
    
    email = auth_data.get("email")
    name = auth_data.get("name")
    picture = auth_data.get("picture")
    session_token = auth_data.get("session_token")
    
    # Check if user exists
    existing_user = await db.users.find_one({"email": email}, {"_id": 0})
    
    if existing_user:
        user_id = existing_user["user_id"]
        # Update user data if needed
        await db.users.update_one(
            {"user_id": user_id},
            {"$set": {"name": name, "picture": picture}}
        )
    else:
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        user_doc = {
            "user_id": user_id,
            "email": email,
            "name": name,
            "picture": picture,
            "gmail_token": None,
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.users.insert_one(user_doc)
    
    # Create session
    session_doc = {
        "session_id": str(uuid.uuid4()),
        "user_id": user_id,
        "session_token": session_token,
        "expires_at": (datetime.now(timezone.utc) + timedelta(days=7)).isoformat(),
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.user_sessions.insert_one(session_doc)
    
    # Set cookie
    response.set_cookie(
        key="session_token",
        value=session_token,
        httponly=True,
        secure=True,
        samesite="none",
        path="/",
        max_age=7 * 24 * 60 * 60
    )
    
    return {
        "user_id": user_id,
        "email": email,
        "name": name,
        "picture": picture
    }

@api_router.get("/auth/me")
async def get_me(user: User = Depends(get_current_user)):
    """Get current user info"""
    return {
        "user_id": user.user_id,
        "email": user.email,
        "name": user.name,
        "picture": user.picture
    }

@api_router.post("/auth/logout")
async def logout(request: Request, response: Response):
    """Logout user"""
    session_token = request.cookies.get("session_token")
    
    if session_token:
        await db.user_sessions.delete_one({"session_token": session_token})
    
    response.delete_cookie(key="session_token", path="/")
    return {"message": "Logged out successfully"}

# ==================== GMAIL SCAN ENDPOINTS ====================

@api_router.post("/scan/start")
async def start_scan(user: User = Depends(get_current_user)):
    """Start scanning Gmail for crypto emails"""
    # Create scan status
    scan_id = f"scan_{uuid.uuid4().hex[:12]}"
    scan_doc = {
        "scan_id": scan_id,
        "user_id": user.user_id,
        "status": "scanning",
        "total_emails": 0,
        "processed_emails": 0,
        "crypto_emails_found": 0,
        "started_at": datetime.now(timezone.utc).isoformat(),
        "completed_at": None
    }
    await db.scans.insert_one(scan_doc)
    
    # Start background scan (simulated for now since we need real Gmail OAuth)
    # In production, this would use the Gmail API
    asyncio.create_task(simulate_scan(scan_id, user.user_id))
    
    return {"scan_id": scan_id, "status": "scanning"}

async def simulate_scan(scan_id: str, user_id: str):
    """Simulate scanning emails (replace with real Gmail API in production)"""
    try:
        # Simulated crypto emails for demo
        demo_emails = [
            {
                "subject": "Your Coinbase account: Bitcoin purchase confirmed",
                "sender": "Coinbase",
                "sender_email": "no-reply@coinbase.com",
                "snippet": "You successfully purchased 0.05 BTC for $2,500.00",
                "category": "exchange",
                "platform": "Coinbase",
                "date": "2023-06-15"
            },
            {
                "subject": "NiceHash Mining Payout Notification",
                "sender": "NiceHash",
                "sender_email": "notifications@nicehash.com",
                "snippet": "Your mining payout of 0.002 BTC has been processed",
                "category": "mining",
                "platform": "NiceHash",
                "date": "2023-08-22"
            },
            {
                "subject": "OpenSea: Your NFT has been sold!",
                "sender": "OpenSea",
                "sender_email": "notifications@opensea.io",
                "snippet": "Congratulations! Your Bored Ape #1234 sold for 2.5 ETH",
                "category": "nft",
                "platform": "OpenSea",
                "date": "2023-05-10"
            },
            {
                "subject": "Binance: Deposit Successful",
                "sender": "Binance",
                "sender_email": "do-not-reply@binance.com",
                "snippet": "Your deposit of 1.0 ETH has been credited to your account",
                "category": "exchange",
                "platform": "Binance",
                "date": "2023-07-03"
            },
            {
                "subject": "Genesis Mining: Daily Mining Report",
                "sender": "Genesis Mining",
                "sender_email": "support@genesis-mining.com",
                "snippet": "Your daily mining output: 0.00015 BTC",
                "category": "mining",
                "platform": "Genesis Mining",
                "date": "2023-04-18"
            },
            {
                "subject": "Ledger: Your order has shipped",
                "sender": "Ledger",
                "sender_email": "orders@ledger.com",
                "snippet": "Your Ledger Nano X hardware wallet is on its way",
                "category": "wallet",
                "platform": "Ledger",
                "date": "2023-02-28"
            },
            {
                "subject": "Rarible: New offer on your NFT",
                "sender": "Rarible",
                "sender_email": "notifications@rarible.com",
                "snippet": "You received an offer of 0.5 ETH for your CryptoPunk",
                "category": "nft",
                "platform": "Rarible",
                "date": "2023-09-05"
            },
            {
                "subject": "Kraken: Withdrawal Confirmation",
                "sender": "Kraken",
                "sender_email": "support@kraken.com",
                "snippet": "Your withdrawal of 5000 USDT has been initiated",
                "category": "exchange",
                "platform": "Kraken",
                "date": "2023-10-12"
            },
            {
                "subject": "F2Pool: Weekly Mining Summary",
                "sender": "F2Pool",
                "sender_email": "reports@f2pool.com",
                "snippet": "Your total earnings this week: 0.008 BTC",
                "category": "mining",
                "platform": "F2Pool",
                "date": "2023-11-20"
            },
            {
                "subject": "MetaMask: Transaction Confirmed",
                "sender": "MetaMask",
                "sender_email": "notifications@metamask.io",
                "snippet": "Your swap of 1 ETH for 1800 USDC was successful",
                "category": "wallet",
                "platform": "MetaMask",
                "date": "2023-12-01"
            }
        ]
        
        total = len(demo_emails)
        await db.scans.update_one(
            {"scan_id": scan_id},
            {"$set": {"total_emails": total}}
        )
        
        for i, email_data in enumerate(demo_emails):
            await asyncio.sleep(0.5)  # Simulate processing time
            
            email_id = f"email_{uuid.uuid4().hex[:12]}"
            email_doc = {
                "email_id": email_id,
                "user_id": user_id,
                "gmail_message_id": f"msg_{uuid.uuid4().hex[:8]}",
                "subject": email_data["subject"],
                "sender": email_data["sender"],
                "sender_email": email_data["sender_email"],
                "date": datetime.fromisoformat(email_data["date"]).isoformat(),
                "snippet": email_data["snippet"],
                "body_preview": email_data["snippet"],
                "category": email_data["category"],
                "platform": email_data["platform"],
                "ai_summary": None,
                "extracted_data": {},
                "scanned_at": datetime.now(timezone.utc).isoformat()
            }
            await db.crypto_emails.insert_one(email_doc)
            
            await db.scans.update_one(
                {"scan_id": scan_id},
                {"$set": {
                    "processed_emails": i + 1,
                    "crypto_emails_found": i + 1
                }}
            )
        
        await db.scans.update_one(
            {"scan_id": scan_id},
            {"$set": {
                "status": "completed",
                "completed_at": datetime.now(timezone.utc).isoformat()
            }}
        )
        
    except Exception as e:
        logger.error(f"Scan error: {e}")
        await db.scans.update_one(
            {"scan_id": scan_id},
            {"$set": {"status": "failed"}}
        )

@api_router.get("/scan/status/{scan_id}")
async def get_scan_status(scan_id: str, user: User = Depends(get_current_user)):
    """Get scan status"""
    scan_doc = await db.scans.find_one(
        {"scan_id": scan_id, "user_id": user.user_id},
        {"_id": 0}
    )
    
    if not scan_doc:
        raise HTTPException(status_code=404, detail="Scan not found")
    
    return scan_doc

@api_router.get("/scan/latest")
async def get_latest_scan(user: User = Depends(get_current_user)):
    """Get latest scan for user"""
    scan_doc = await db.scans.find_one(
        {"user_id": user.user_id},
        {"_id": 0},
        sort=[("started_at", -1)]
    )
    
    return scan_doc

# ==================== EMAIL ENDPOINTS ====================

@api_router.get("/emails")
async def get_emails(
    category: Optional[str] = None,
    platform: Optional[str] = None,
    recovered: Optional[bool] = None,
    user: User = Depends(get_current_user)
):
    """Get crypto emails for user with optional filters"""
    query = {"user_id": user.user_id}
    
    if category and category != "all":
        query["category"] = category
    if platform:
        query["platform"] = platform
    if recovered is not None:
        query["is_recovered"] = recovered
    
    emails = await db.crypto_emails.find(query, {"_id": 0}).sort("date", -1).to_list(500)
    return emails

@api_router.get("/emails/{email_id}")
async def get_email_detail(email_id: str, user: User = Depends(get_current_user)):
    """Get single email detail"""
    email_doc = await db.crypto_emails.find_one(
        {"email_id": email_id, "user_id": user.user_id},
        {"_id": 0}
    )
    
    if not email_doc:
        raise HTTPException(status_code=404, detail="Email not found")
    
    return email_doc

@api_router.post("/emails/{email_id}/summarize")
async def summarize_email(email_id: str, user: User = Depends(get_current_user)):
    """Generate AI summary for email"""
    email_doc = await db.crypto_emails.find_one(
        {"email_id": email_id, "user_id": user.user_id},
        {"_id": 0}
    )
    
    if not email_doc:
        raise HTTPException(status_code=404, detail="Email not found")
    
    # Generate AI summary using Emergent LLM
    try:
        from emergentintegrations.llm.chat import LlmChat, UserMessage
        
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"summary_{email_id}",
            system_message="You are a crypto account recovery specialist. Analyze emails and extract key information about cryptocurrency accounts, wallets, mining operations, NFTs, and exchanges. Be concise but thorough."
        )
        chat.with_model("openai", "gpt-5.2")
        
        prompt = f"""Analyze this cryptocurrency-related email and provide a brief summary:

Subject: {email_doc['subject']}
From: {email_doc['sender']} ({email_doc['sender_email']})
Date: {email_doc['date']}
Content: {email_doc['snippet']}

Provide:
1. Type of account/service (Mining/NFT/Exchange/Wallet)
2. Platform name
3. Key action or information
4. Any account identifiers or wallet addresses mentioned
5. Recommended next steps to recover access"""
        
        user_message = UserMessage(text=prompt)
        summary = await chat.send_message(user_message)
        
        # Update email with summary
        await db.crypto_emails.update_one(
            {"email_id": email_id},
            {"$set": {"ai_summary": summary}}
        )
        
        return {"email_id": email_id, "summary": summary}
        
    except Exception as e:
        logger.error(f"AI summary error: {e}")
        # Fallback summary
        fallback_summary = f"Email from {email_doc['platform'] or email_doc['sender']} ({email_doc['category']}): {email_doc['snippet']}"
        return {"email_id": email_id, "summary": fallback_summary}

@api_router.post("/emails/{email_id}/recover")
async def mark_as_recovered(email_id: str, user: User = Depends(get_current_user)):
    """Mark an email/account as recovered"""
    result = await db.crypto_emails.update_one(
        {"email_id": email_id, "user_id": user.user_id},
        {"$set": {"is_recovered": True, "recovered_at": datetime.now(timezone.utc).isoformat()}}
    )
    
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Email not found")
    
    return {"email_id": email_id, "is_recovered": True}

@api_router.post("/emails/{email_id}/unmark-recover")
async def unmark_as_recovered(email_id: str, user: User = Depends(get_current_user)):
    """Unmark an email/account as recovered"""
    result = await db.crypto_emails.update_one(
        {"email_id": email_id, "user_id": user.user_id},
        {"$set": {"is_recovered": False, "recovered_at": None}}
    )
    
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Email not found")
    
    return {"email_id": email_id, "is_recovered": False}

@api_router.post("/emails/{email_id}/notes")
async def add_note(email_id: str, request: Request, user: User = Depends(get_current_user)):
    """Add a note to an email"""
    data = await request.json()
    note = data.get("note", "")
    
    result = await db.crypto_emails.update_one(
        {"email_id": email_id, "user_id": user.user_id},
        {"$set": {"user_notes": note}}
    )
    
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Email not found")
    
    return {"email_id": email_id, "note": note}

# ==================== STATS ENDPOINTS ====================

@api_router.get("/stats")
async def get_stats(user: User = Depends(get_current_user)):
    """Get dashboard statistics"""
    # Count by category
    pipeline = [
        {"$match": {"user_id": user.user_id}},
        {"$group": {"_id": "$category", "count": {"$sum": 1}}}
    ]
    
    category_counts = {}
    async for doc in db.crypto_emails.aggregate(pipeline):
        category_counts[doc["_id"]] = doc["count"]
    
    # Count by platform
    platform_pipeline = [
        {"$match": {"user_id": user.user_id, "platform": {"$ne": None}}},
        {"$group": {"_id": "$platform", "count": {"$sum": 1}}}
    ]
    
    platform_counts = {}
    async for doc in db.crypto_emails.aggregate(platform_pipeline):
        platform_counts[doc["_id"]] = doc["count"]
    
    # Count recovered
    recovered_count = await db.crypto_emails.count_documents({"user_id": user.user_id, "is_recovered": True})
    total_emails = sum(category_counts.values())
    
    return {
        "total_emails": total_emails,
        "recovered_count": recovered_count,
        "recovery_percentage": round((recovered_count / total_emails * 100) if total_emails > 0 else 0, 1),
        "by_category": category_counts,
        "by_platform": platform_counts,
        "categories": {
            "mining": category_counts.get("mining", 0),
            "nft": category_counts.get("nft", 0),
            "exchange": category_counts.get("exchange", 0),
            "wallet": category_counts.get("wallet", 0),
            "other": category_counts.get("other", 0)
        }
    }

@api_router.get("/platforms")
async def get_platforms(user: User = Depends(get_current_user)):
    """Get unique platforms found"""
    platforms = await db.crypto_emails.distinct("platform", {"user_id": user.user_id, "platform": {"$ne": None}})
    return platforms

@api_router.get("/timeline")
async def get_timeline(user: User = Depends(get_current_user)):
    """Get emails organized by date for timeline view"""
    emails = await db.crypto_emails.find(
        {"user_id": user.user_id},
        {"_id": 0}
    ).sort("date", 1).to_list(500)
    
    # Group by month/year
    timeline = {}
    for email in emails:
        date_str = email.get("date", "")
        if date_str:
            try:
                date = datetime.fromisoformat(date_str.replace("Z", "+00:00")) if isinstance(date_str, str) else date_str
                key = date.strftime("%Y-%m")
                if key not in timeline:
                    timeline[key] = []
                timeline[key].append(email)
            except:
                pass
    
    return timeline

# ==================== EXPORT ENDPOINTS ====================

@api_router.get("/export/csv")
async def export_csv(user: User = Depends(get_current_user)):
    """Export emails as CSV"""
    import csv
    import io
    
    emails = await db.crypto_emails.find(
        {"user_id": user.user_id},
        {"_id": 0}
    ).sort("date", -1).to_list(500)
    
    output = io.StringIO()
    writer = csv.writer(output)
    
    # Header
    writer.writerow([
        "Platform", "Category", "Subject", "Sender", "Email", "Date", 
        "Recovered", "Notes", "AI Summary"
    ])
    
    # Data rows
    for email in emails:
        writer.writerow([
            email.get("platform", ""),
            email.get("category", ""),
            email.get("subject", ""),
            email.get("sender", ""),
            email.get("sender_email", ""),
            email.get("date", ""),
            "Yes" if email.get("is_recovered") else "No",
            email.get("user_notes", ""),
            (email.get("ai_summary", "") or "")[:200]  # Truncate summary
        ])
    
    csv_content = output.getvalue()
    
    from fastapi.responses import Response
    return Response(
        content=csv_content,
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=crypto_recovery_export.csv"}
    )

@api_router.get("/export/json")
async def export_json(user: User = Depends(get_current_user)):
    """Export emails as JSON"""
    emails = await db.crypto_emails.find(
        {"user_id": user.user_id},
        {"_id": 0}
    ).sort("date", -1).to_list(500)
    
    stats = await get_stats(user)
    
    export_data = {
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "user_email": user.email,
        "stats": stats,
        "emails": emails
    }
    
    import json
    from fastapi.responses import Response
    return Response(
        content=json.dumps(export_data, indent=2, default=str),
        media_type="application/json",
        headers={"Content-Disposition": "attachment; filename=crypto_recovery_export.json"}
    )

# ==================== ROOT ENDPOINT ====================

@api_router.get("/")
async def root():
    return {"message": "Crypto Recovery Agent API", "status": "running"}

# Include router
app.include_router(api_router)

# Get allowed origins from environment
allowed_origins = os.environ.get('CORS_ORIGINS', '*').split(',')
if '*' in allowed_origins:
    # For development, allow all emergentagent.com subdomains
    allowed_origins = [
        "https://wallet-recovery-37.preview.emergentagent.com",
        "http://localhost:3000",
        "http://127.0.0.1:3000"
    ]

# CORS middleware - must be before routes
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=allowed_origins,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
    allow_headers=["*"],
    expose_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
