#!/usr/bin/env python3
"""
Enhanced Backend API Testing with Real Authentication
Tests authenticated endpoints using real MongoDB session
"""

import requests
import sys
import json
import time
from datetime import datetime
from typing import Dict, Any, Optional

class AuthenticatedAPITester:
    def __init__(self, base_url: str = "https://wallet-recovery-37.preview.emergentagent.com"):
        self.base_url = base_url
        self.session_token = "test_session_1768079793457"  # Real session from MongoDB
        self.user_id = "test-user-1768079793457"
        self.tests_run = 0
        self.tests_passed = 0
        self.scan_id = None
        self.email_id = None
        self.results = []

    def log_result(self, test_name: str, success: bool, details: str = "", response_data: Any = None):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {test_name}: PASSED")
        else:
            print(f"❌ {test_name}: FAILED - {details}")
        
        self.results.append({
            "test": test_name,
            "success": success,
            "details": details,
            "response_data": response_data
        })

    def make_request(self, method: str, endpoint: str, data: Dict = None, expected_status: int = 200) -> tuple[bool, Dict]:
        """Make API request with proper headers"""
        url = f"{self.base_url}/api/{endpoint}" if not endpoint.startswith('/') else f"{self.base_url}{endpoint}"
        headers = {'Content-Type': 'application/json'}
        
        if self.session_token:
            headers['Authorization'] = f'Bearer {self.session_token}'

        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=30)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=30)
            else:
                return False, {"error": f"Unsupported method: {method}"}

            success = response.status_code == expected_status
            try:
                response_data = response.json()
            except:
                response_data = {"status_code": response.status_code, "text": response.text[:200]}

            return success, response_data

        except requests.exceptions.RequestException as e:
            return False, {"error": str(e)}

    def test_authenticated_endpoints(self):
        """Test all authenticated endpoints"""
        print("\n🔐 Testing Authenticated Endpoints...")
        
        # Test /auth/me with valid token
        success, data = self.make_request('GET', 'auth/me')
        if success and data.get('user_id') == self.user_id:
            self.log_result("Auth Me (With Token)", True, f"User authenticated: {data.get('name')}")
        else:
            self.log_result("Auth Me (With Token)", False, f"Auth failed: {data}")

        # Test scan start
        success, data = self.make_request('POST', 'scan/start')
        if success and data.get('scan_id'):
            self.scan_id = data.get('scan_id')
            self.log_result("Start Scan", True, f"Scan started: {self.scan_id}")
        else:
            self.log_result("Start Scan", False, f"Scan failed: {data}")

        # Wait a moment for scan to process
        if self.scan_id:
            print("⏳ Waiting for scan to process...")
            time.sleep(3)
            
            # Test scan status
            success, data = self.make_request('GET', f'scan/status/{self.scan_id}')
            if success and data.get('scan_id') == self.scan_id:
                self.log_result("Scan Status", True, f"Status: {data.get('status')}, Found: {data.get('crypto_emails_found', 0)} emails")
            else:
                self.log_result("Scan Status", False, f"Status check failed: {data}")

        # Test get latest scan
        success, data = self.make_request('GET', 'scan/latest')
        if success and data.get('scan_id'):
            self.log_result("Latest Scan", True, f"Latest scan: {data.get('scan_id')}")
        else:
            self.log_result("Latest Scan", False, f"No scan found: {data}")

        # Test get emails
        success, data = self.make_request('GET', 'emails')
        if success and isinstance(data, list):
            email_count = len(data)
            self.log_result("Get Emails", True, f"Retrieved {email_count} emails")
            if email_count > 0:
                self.email_id = data[0].get('email_id')
        else:
            self.log_result("Get Emails", False, f"Failed to get emails: {data}")

        # Test get emails with category filter
        success, data = self.make_request('GET', 'emails?category=mining')
        if success and isinstance(data, list):
            self.log_result("Get Emails (Mining Filter)", True, f"Retrieved {len(data)} mining emails")
        else:
            self.log_result("Get Emails (Mining Filter)", False, f"Filter failed: {data}")

        # Test get stats
        success, data = self.make_request('GET', 'stats')
        if success and 'total_emails' in data:
            self.log_result("Get Stats", True, f"Total emails: {data.get('total_emails')}, Categories: {data.get('categories', {})}")
        else:
            self.log_result("Get Stats", False, f"Stats failed: {data}")

        # Test get platforms
        success, data = self.make_request('GET', 'platforms')
        if success and isinstance(data, list):
            self.log_result("Get Platforms", True, f"Found {len(data)} platforms: {data}")
        else:
            self.log_result("Get Platforms", False, f"Platforms failed: {data}")

        # Test get timeline
        success, data = self.make_request('GET', 'timeline')
        if success and isinstance(data, dict):
            self.log_result("Get Timeline", True, f"Timeline has {len(data)} time periods")
        else:
            self.log_result("Get Timeline", False, f"Timeline failed: {data}")

        # Test email detail and summarize
        if self.email_id:
            success, data = self.make_request('GET', f'emails/{self.email_id}')
            if success and data.get('email_id') == self.email_id:
                self.log_result("Get Email Detail", True, f"Email: {data.get('subject', 'No subject')}")
            else:
                self.log_result("Get Email Detail", False, f"Email detail failed: {data}")

            # Test AI summarize
            success, data = self.make_request('POST', f'emails/{self.email_id}/summarize')
            if success and data.get('summary'):
                self.log_result("AI Email Summary", True, f"Summary generated: {len(data.get('summary', ''))} chars")
            else:
                self.log_result("AI Email Summary", False, f"Summary failed: {data}")

    def run_all_tests(self):
        """Run all authenticated tests"""
        print("🚀 Starting Authenticated API Tests")
        print(f"🎯 Testing against: {self.base_url}")
        print(f"🔑 Using session token: {self.session_token[:20]}...")
        print("=" * 60)

        self.test_authenticated_endpoints()

        # Print summary
        print("\n" + "=" * 60)
        print("📋 AUTHENTICATED TEST SUMMARY")
        print("=" * 60)
        print(f"Total Tests: {self.tests_run}")
        print(f"Passed: {self.tests_passed}")
        print(f"Failed: {self.tests_run - self.tests_passed}")
        print(f"Success Rate: {(self.tests_passed/self.tests_run)*100:.1f}%")
        
        # Detailed results
        print("\n📝 DETAILED RESULTS:")
        for result in self.results:
            status = "✅" if result["success"] else "❌"
            print(f"{status} {result['test']}")
            if result["details"]:
                print(f"   └─ {result['details']}")

        return self.tests_passed == self.tests_run

def main():
    """Main test execution"""
    tester = AuthenticatedAPITester()
    
    try:
        success = tester.run_all_tests()
        return 0 if success else 1
    except KeyboardInterrupt:
        print("\n⚠️ Tests interrupted by user")
        return 1
    except Exception as e:
        print(f"\n💥 Test execution failed: {e}")
        return 1

if __name__ == "__main__":
    sys.exit(main())