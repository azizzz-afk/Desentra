import requests
import sys
import json
from datetime import datetime

class DesentraAPITester:
    def __init__(self, base_url="https://party-helper.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.admin_token = None
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []

    def log_test(self, name, success, details=""):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
        
        result = {
            "test": name,
            "success": success,
            "details": details,
            "timestamp": datetime.now().isoformat()
        }
        self.test_results.append(result)
        
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status} - {name}")
        if details:
            print(f"    Details: {details}")

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.api_url}/{endpoint}"
        test_headers = {'Content-Type': 'application/json'}
        
        if headers:
            test_headers.update(headers)
        
        if self.admin_token and 'Authorization' not in test_headers:
            test_headers['Authorization'] = f'Bearer {self.admin_token}'

        try:
            if method == 'GET':
                response = requests.get(url, headers=test_headers, timeout=30)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=test_headers, timeout=30)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=test_headers, timeout=30)
            elif method == 'DELETE':
                response = requests.delete(url, headers=test_headers, timeout=30)

            success = response.status_code == expected_status
            details = f"Status: {response.status_code}"
            
            if not success:
                details += f" (Expected: {expected_status})"
                try:
                    error_data = response.json()
                    details += f", Response: {error_data}"
                except:
                    details += f", Response: {response.text[:200]}"
            
            self.log_test(name, success, details)
            
            return success, response.json() if success and response.content else {}

        except Exception as e:
            self.log_test(name, False, f"Error: {str(e)}")
            return False, {}

    def test_admin_login(self):
        """Test admin login functionality"""
        print("\n🔐 Testing Admin Authentication...")
        
        # Test login with correct credentials
        success, response = self.run_test(
            "Admin Login - Valid Credentials",
            "POST",
            "admin/login",
            200,
            data={"username": "admin", "password": "admin123"}
        )
        
        if success and 'access_token' in response:
            self.admin_token = response['access_token']
            return True
        
        # Test login with invalid credentials
        self.run_test(
            "Admin Login - Invalid Credentials",
            "POST", 
            "admin/login",
            401,
            data={"username": "wrong", "password": "wrong"}
        )
        
        return False

    def test_faq_management(self):
        """Test FAQ CRUD operations"""
        print("\n📝 Testing FAQ Management...")
        
        if not self.admin_token:
            self.log_test("FAQ Management", False, "No admin token available")
            return False

        # Test get empty FAQs list
        self.run_test(
            "Get FAQs - Empty List",
            "GET",
            "admin/faqs",
            200
        )

        # Test create FAQ
        faq_data = {
            "question": "What is DESENTRA's main vision?",
            "answer": "DESENTRA aims to build transparent, technology-driven governance for the future.",
            "category": "Vision & Mission"
        }
        
        success, response = self.run_test(
            "Create FAQ",
            "POST",
            "admin/faqs",
            200,
            data=faq_data
        )
        
        faq_id = None
        if success and 'id' in response:
            faq_id = response['id']
        
        # Test get FAQs after creation
        self.run_test(
            "Get FAQs - After Creation",
            "GET",
            "admin/faqs", 
            200
        )

        # Test update FAQ
        if faq_id:
            update_data = {
                "answer": "DESENTRA aims to build transparent, technology-driven governance for a better future through innovation."
            }
            self.run_test(
                "Update FAQ",
                "PUT",
                f"admin/faqs/{faq_id}",
                200,
                data=update_data
            )

        # Test delete FAQ
        if faq_id:
            self.run_test(
                "Delete FAQ",
                "DELETE",
                f"admin/faqs/{faq_id}",
                200
            )

        return True

    def test_public_endpoints(self):
        """Test public endpoints"""
        print("\n🌐 Testing Public Endpoints...")
        
        # Test public FAQ access
        self.run_test(
            "Public FAQs Access",
            "GET",
            "faqs",
            200
        )

    def test_chat_functionality(self):
        """Test chat functionality with AI"""
        print("\n💬 Testing Chat Functionality...")
        
        # Test chat endpoint
        chat_data = {
            "message": "What is DESENTRA?",
            "session_id": "test-session-123"
        }
        
        # Note: This might take longer due to AI processing
        print("    Note: Chat test may take 10-15 seconds due to AI processing...")
        success, response = self.run_test(
            "Chat with AI",
            "POST",
            "chat",
            200,
            data=chat_data
        )
        
        if success:
            if 'response' in response and 'session_id' in response:
                self.log_test("Chat Response Format", True, "Response contains required fields")
            else:
                self.log_test("Chat Response Format", False, "Missing required response fields")

    def test_unauthorized_access(self):
        """Test unauthorized access to admin endpoints"""
        print("\n🚫 Testing Unauthorized Access...")
        
        # Temporarily remove token
        temp_token = self.admin_token
        self.admin_token = None
        
        self.run_test(
            "Unauthorized FAQ Access",
            "GET",
            "admin/faqs",
            401
        )
        
        self.run_test(
            "Unauthorized FAQ Creation",
            "POST",
            "admin/faqs",
            401,
            data={"question": "test", "answer": "test", "category": "test"}
        )
        
        # Restore token
        self.admin_token = temp_token

    def run_all_tests(self):
        """Run all tests"""
        print("🚀 Starting DESENTRA API Tests...")
        print(f"Testing against: {self.base_url}")
        
        # Test admin authentication
        if not self.test_admin_login():
            print("❌ Admin login failed - stopping FAQ management tests")
        else:
            # Test FAQ management
            self.test_faq_management()
            
            # Test unauthorized access
            self.test_unauthorized_access()
        
        # Test public endpoints
        self.test_public_endpoints()
        
        # Test chat functionality
        self.test_chat_functionality()
        
        # Print summary
        print(f"\n📊 Test Summary:")
        print(f"Tests Run: {self.tests_run}")
        print(f"Tests Passed: {self.tests_passed}")
        print(f"Success Rate: {(self.tests_passed/self.tests_run)*100:.1f}%")
        
        return self.tests_passed == self.tests_run

def main():
    tester = DesentraAPITester()
    success = tester.run_all_tests()
    
    # Save detailed results
    with open('/app/backend_test_results.json', 'w') as f:
        json.dump({
            'summary': {
                'tests_run': tester.tests_run,
                'tests_passed': tester.tests_passed,
                'success_rate': (tester.tests_passed/tester.tests_run)*100 if tester.tests_run > 0 else 0
            },
            'results': tester.test_results
        }, f, indent=2)
    
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())