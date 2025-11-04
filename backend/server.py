from fastapi import FastAPI, APIRouter, HTTPException, Depends, Header
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import httpx
from emergentintegrations.llm.chat import LlmChat, UserMessage
import bcrypt
import jwt

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# JWT Configuration
JWT_SECRET = os.environ.get('JWT_SECRET_KEY', 'desentra-secret')
JWT_ALGORITHM = 'HS256'

# Define Models
class FAQ(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    question: str
    answer: str
    category: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class FAQCreate(BaseModel):
    question: str
    answer: str
    category: str

class FAQUpdate(BaseModel):
    question: Optional[str] = None
    answer: Optional[str] = None
    category: Optional[str] = None

class AdminLogin(BaseModel):
    username: str
    password: str

class AdminCreate(BaseModel):
    username: str
    password: str

class ChatMessage(BaseModel):
    message: str
    session_id: Optional[str] = None

class ChatResponse(BaseModel):
    response: str
    session_id: str
    language: str

# Helper functions
def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(hours=24)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, JWT_SECRET, algorithm=JWT_ALGORITHM)

def verify_token(authorization: str = Header(None)):
    if not authorization:
        raise HTTPException(status_code=401, detail="Authorization header missing")
    
    try:
        if authorization.startswith("Bearer "):
            token = authorization.split(" ")[1]
        else:
            token = authorization
        
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        return payload
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

async def detect_location_from_ip(ip: str) -> str:
    """Detect country from IP address using ip-api.com (free service)"""
    try:
        async with httpx.AsyncClient() as client:
            response = await client.get(f"http://ip-api.com/json/{ip}")
            data = response.json()
            
            if data.get('status') == 'success':
                country_code = data.get('countryCode', 'US')
                return 'id' if country_code == 'ID' else 'en'
            return 'en'
    except Exception as e:
        logging.error(f"Error detecting location: {e}")
        return 'en'

async def get_faq_context() -> str:
    """Get all FAQs as context for the AI"""
    faqs = await db.faqs.find({}, {"_id": 0}).to_list(1000)
    
    if not faqs:
        return "No FAQ data available yet."
    
    context = "Available FAQs about DESENTRA:\n\n"
    for faq in faqs:
        context += f"Q: {faq['question']}\nA: {faq['answer']}\n\n"
    
    return context

# Admin Routes
@api_router.post("/admin/register")
async def register_admin(admin: AdminCreate):
    # Check if admin already exists
    existing = await db.admins.find_one({"username": admin.username})
    if existing:
        raise HTTPException(status_code=400, detail="Admin already exists")
    
    # Hash password
    hashed_password = bcrypt.hashpw(admin.password.encode('utf-8'), bcrypt.gensalt())
    
    admin_doc = {
        "id": str(uuid.uuid4()),
        "username": admin.username,
        "password": hashed_password.decode('utf-8'),
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.admins.insert_one(admin_doc)
    return {"message": "Admin created successfully"}

@api_router.post("/admin/login")
async def login_admin(admin: AdminLogin):
    # Find admin
    admin_doc = await db.admins.find_one({"username": admin.username})
    if not admin_doc:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    # Verify password
    if not bcrypt.checkpw(admin.password.encode('utf-8'), admin_doc['password'].encode('utf-8')):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    # Create token
    token = create_access_token({"username": admin.username})
    return {"access_token": token, "token_type": "bearer"}

# FAQ Management Routes (Admin only)
@api_router.get("/admin/faqs", response_model=List[FAQ])
async def get_all_faqs_admin(authorization: str = Header(None)):
    verify_token(authorization)
    
    faqs = await db.faqs.find({}, {"_id": 0}).to_list(1000)
    
    for faq in faqs:
        if isinstance(faq.get('created_at'), str):
            faq['created_at'] = datetime.fromisoformat(faq['created_at'])
        if isinstance(faq.get('updated_at'), str):
            faq['updated_at'] = datetime.fromisoformat(faq['updated_at'])
    
    return faqs

@api_router.post("/admin/faqs", response_model=FAQ)
async def create_faq(faq: FAQCreate, authorization: str = Header(None)):
    verify_token(authorization)
    
    faq_obj = FAQ(**faq.model_dump())
    doc = faq_obj.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    doc['updated_at'] = doc['updated_at'].isoformat()
    
    await db.faqs.insert_one(doc)
    return faq_obj

@api_router.put("/admin/faqs/{faq_id}", response_model=FAQ)
async def update_faq(faq_id: str, faq_update: FAQUpdate, authorization: str = Header(None)):
    verify_token(authorization)
    
    existing = await db.faqs.find_one({"id": faq_id}, {"_id": 0})
    if not existing:
        raise HTTPException(status_code=404, detail="FAQ not found")
    
    update_data = {k: v for k, v in faq_update.model_dump().items() if v is not None}
    update_data['updated_at'] = datetime.now(timezone.utc).isoformat()
    
    await db.faqs.update_one({"id": faq_id}, {"$set": update_data})
    
    updated_faq = await db.faqs.find_one({"id": faq_id}, {"_id": 0})
    if isinstance(updated_faq['created_at'], str):
        updated_faq['created_at'] = datetime.fromisoformat(updated_faq['created_at'])
    if isinstance(updated_faq['updated_at'], str):
        updated_faq['updated_at'] = datetime.fromisoformat(updated_faq['updated_at'])
    
    return FAQ(**updated_faq)

@api_router.delete("/admin/faqs/{faq_id}")
async def delete_faq(faq_id: str, authorization: str = Header(None)):
    verify_token(authorization)
    
    result = await db.faqs.delete_one({"id": faq_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="FAQ not found")
    
    return {"message": "FAQ deleted successfully"}

# Public FAQ Routes
@api_router.get("/faqs", response_model=List[FAQ])
async def get_public_faqs():
    faqs = await db.faqs.find({}, {"_id": 0}).to_list(1000)
    
    for faq in faqs:
        if isinstance(faq.get('created_at'), str):
            faq['created_at'] = datetime.fromisoformat(faq['created_at'])
        if isinstance(faq.get('updated_at'), str):
            faq['updated_at'] = datetime.fromisoformat(faq['updated_at'])
    
    return faqs

# Chat Route
@api_router.post("/chat", response_model=ChatResponse)
async def chat_with_ai(chat_msg: ChatMessage, x_forwarded_for: Optional[str] = Header(None)):
    # Detect user location
    user_ip = x_forwarded_for.split(',')[0].strip() if x_forwarded_for else '8.8.8.8'
    language = await detect_location_from_ip(user_ip)
    
    # Get FAQ context
    faq_context = await get_faq_context()
    
    # Create system message based on language
    if language == 'id':
        system_message = f"""Anda adalah asisten FAQ untuk DESENTRA, partai politik berbasis digital yang fokus pada inovasi, transparansi, dan keterlibatan masyarakat.

Instruksi:
- Jawab pertanyaan dalam Bahasa Indonesia
- Tetap netral, sopan, dan profesional
- Jaga jawaban tetap singkat (di bawah 100 kata) kecuali diminta penjelasan detail
- Jika tidak tahu jawaban, katakan: "Saya tidak memiliki informasi tersebut saat ini, tetapi Anda dapat menghubungi tim kami melalui halaman kontak resmi."
- Hanya diskusikan topik terkait program, kebijakan, atau informasi organisasi partai
- Jangan diskusikan topik di luar DESENTRA

Konteks FAQ:
{faq_context}
"""
    else:
        system_message = f"""You are an FAQ assistant for DESENTRA, a digital-based political party focused on innovation, transparency, and civic engagement.

Instructions:
- Respond in English
- Stay neutral, polite, and professional
- Keep answers short (under 100 words) unless detailed explanation is requested
- If you don't know the answer, say: "I don't have that information right now, but you can contact our team through the official contact page."
- Only discuss topics related to the party's programs, policies, or organizational information
- Do not discuss topics unrelated to DESENTRA

FAQ Context:
{faq_context}
"""
    
    # Generate session ID if not provided
    session_id = chat_msg.session_id or str(uuid.uuid4())
    
    # Initialize LLM Chat
    chat = LlmChat(
        api_key=os.environ['EMERGENT_LLM_KEY'],
        session_id=session_id,
        system_message=system_message
    ).with_model("anthropic", "claude-3-7-sonnet-20250219")
    
    # Create user message
    user_message = UserMessage(text=chat_msg.message)
    
    # Get AI response
    try:
        response = await chat.send_message(user_message)
        
        # Store chat history
        chat_doc = {
            "session_id": session_id,
            "user_message": chat_msg.message,
            "ai_response": response,
            "language": language,
            "timestamp": datetime.now(timezone.utc).isoformat()
        }
        await db.chat_history.insert_one(chat_doc)
        
        return ChatResponse(
            response=response,
            session_id=session_id,
            language=language
        )
    except Exception as e:
        logging.error(f"Error in chat: {e}")
        error_msg = "Maaf, terjadi kesalahan. Silakan coba lagi." if language == 'id' else "Sorry, an error occurred. Please try again."
        raise HTTPException(status_code=500, detail=error_msg)

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
