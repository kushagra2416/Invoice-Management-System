import os
import json
import google.generativeai as genai
from typing import Dict, Any, List
from datetime import datetime
from decimal import Decimal

class GeminiAIService:
    """Service class for interacting with Gemini API to process natural language commands"""
    
    def __init__(self, api_key: str):
        """Initialize Gemini AI service with API key"""
        genai.configure(api_key=api_key)
        self.model = genai.GenerativeModel(
            model_name='gemini-1.5-flash',
            generation_config={
                'temperature': 0.7,
                'top_p': 0.95,
                'top_k': 40,
                'max_output_tokens': 2048,
            }
        )
        
    def process_command(self, user_message: str, context: Dict[str, Any]) -> Dict[str, Any]:
        """
        Process a user command and return structured response
        
        Args:
            user_message: The user's natural language command
            context: Context including user_id, session info, etc.
            
        Returns:
            Dictionary with 'action', 'parameters', 'response' keys
        """
        
        # Build the system prompt with available operations
        system_prompt = self._build_system_prompt()
        
        # Create the full prompt
        full_prompt = f"""{system_prompt}

User ID: {context.get('user_id')}
User Role: {context.get('user_role')}

User Command: {user_message}

Analyze the user's command and respond with a JSON object containing:
1. "action": The operation to perform (e.g., "create_product", "list_products", "create_customer", "create_invoice", "search_invoices", "get_stats", etc.)
2. "parameters": A dictionary of parameters needed for the action
3. "response_message": A friendly message to show the user

If the command is unclear or you need more information, set action to "clarification_needed" and explain what's missing in response_message.

Respond ONLY with valid JSON, no other text."""

        try:
            # Generate response from Gemini
            response = self.model.generate_content(full_prompt)
            response_text = response.text.strip()
            
            # Remove markdown code blocks if present
            if response_text.startswith('```json'):
                response_text = response_text[7:]
            if response_text.startswith('```'):
                response_text = response_text[3:]
            if response_text.endswith('```'):
                response_text = response_text[:-3]
            response_text = response_text.strip()
            
            # Parse JSON response
            result = json.loads(response_text)
            
            return result
            
        except json.JSONDecodeError as e:
            return {
                'action': 'error',
                'parameters': {},
                'response_message': f'Sorry, I had trouble understanding that command. Could you rephrase it?'
            }
        except Exception as e:
            return {
                'action': 'error',
                'parameters': {},
                'response_message': f'An error occurred while processing your request: {str(e)}'
            }
    
    def _build_system_prompt(self) -> str:
        """Build the system prompt with available operations"""
        return """You are an AI assistant for an Invoice Management System. You help sellers manage their products, customers, and invoices through natural language commands.

Available Operations:

PRODUCT OPERATIONS:
- create_product: Create a new product
  Parameters: name (string), price (number), description (string, optional), stock (number)
  Example: "Add a new product called Laptop with price 50000 and stock 10"

- list_products: List all products or search for products
  Parameters: search_query (string, optional)
  Example: "Show me all my products" or "Find products with name Laptop"

- update_product: Update an existing product
  Parameters: product_identifier (string, name or ID), updates (dict with fields to update)
  Example: "Update the price of Laptop to 55000"

- delete_product: Delete a product
  Parameters: product_identifier (string, name or ID)
  Example: "Delete the product Laptop"

CUSTOMER OPERATIONS:
- create_customer: Create a new customer
  Parameters: name (string), email (string), phone (string), address (string)
  Example: "Create a customer named John Doe with email john@example.com"

- list_customers: List all customers or search for customers
  Parameters: search_query (string, optional)
  Example: "Show me all customers" or "Find customer John Doe"

- update_customer: Update an existing customer
  Parameters: customer_identifier (string, name or email), updates (dict)
  Example: "Update John Doe's phone to 9876543210"

- delete_customer: Delete a customer
  Parameters: customer_identifier (string, name or email)
  Example: "Delete customer John Doe"

INVOICE OPERATIONS:
- create_invoice: Create a new invoice
  Parameters: customer_identifier (string), items (list of {product_identifier, quantity, discount}), tax (number, optional)
  Example: "Create an invoice for John Doe with 2 Laptops"

- list_invoices: List invoices with optional filters
  Parameters: status (string, optional: pending/paid/overdue), customer_identifier (string, optional), date_range (dict, optional)
  Example: "Show me all pending invoices" or "Show invoices for John Doe"

- update_invoice: Update invoice status or details
  Parameters: invoice_identifier (string), updates (dict)
  Example: "Mark invoice INV-001 as paid"

- delete_invoice: Delete an invoice
  Parameters: invoice_identifier (string)
  Example: "Delete invoice INV-001"

STATISTICS & QUERIES:
- get_stats: Get dashboard statistics
  Parameters: stat_type (string, optional: revenue/invoices/products/customers)
  Example: "What's my total revenue?" or "How many pending invoices do I have?"

- search: General search across entities
  Parameters: query (string), entity_type (string, optional)
  Example: "Search for anything related to John"

GENERAL:
- help: Show available commands
- clarification_needed: When the command is ambiguous

Parse the user's natural language command and determine which operation they want to perform. Extract the relevant parameters from their message. Be intelligent about understanding variations in how users might phrase commands."""

    def generate_response_message(self, action: str, result: Any, error: str = None) -> str:
        """Generate a friendly response message based on the action result"""
        
        if error:
            return f"❌ {error}"
        
        action_messages = {
            'create_product': '✅ Product created successfully!',
            'update_product': '✅ Product updated successfully!',
            'delete_product': '✅ Product deleted successfully!',
            'create_customer': '✅ Customer created successfully!',
            'update_customer': '✅ Customer updated successfully!',
            'delete_customer': '✅ Customer deleted successfully!',
            'create_invoice': '✅ Invoice created successfully!',
            'update_invoice': '✅ Invoice updated successfully!',
            'delete_invoice': '✅ Invoice deleted successfully!',
        }
        
        return action_messages.get(action, '✅ Operation completed successfully!')
