# main.py - Recural AI Secure Production Engine
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from google import genai
from typing import Optional
from dotenv import load_dotenv # 🔥 New secure library
import sqlite3
import os
import time

# Load environment variables from .env file
load_dotenv()

app = FastAPI(title="Recural AI - Enterprise Brain Node v2.0")

VAULT_DIR = "../recural-data-vault"
DB_PATH = os.path.join(VAULT_DIR, "temporal_vault.db")
os.makedirs(VAULT_DIR, exist_ok=True)

def init_db():
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS chat_sessions (
            session_id TEXT PRIMARY KEY,
            title TEXT,
            created_at REAL
        )
    """)
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS chat_messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            session_id TEXT,
            role TEXT,
            content TEXT,
            timestamp REAL,
            agent_name TEXT,
            mode TEXT
        )
    """)
    conn.commit()
    conn.close()

init_db()

# 🔥 SECURE: Now fetches the API key safely from environment variables
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")

if not GEMINI_API_KEY:
    print("🚨 WARNING: GEMINI_API_KEY missing in Environment Variables!")
    ai_client = None
else:
    ai_client = genai.Client(api_key=GEMINI_API_KEY)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class ChatExecutionRequest(BaseModel):
    session_id: Optional[str] = None
    agent_name: str
    mode: str
    user_query: str

@app.get("/")
def health_check():
    return {"status": "online", "secure": True}

@app.post("/api/execute-chat")
def execute_chat_flow(request: ChatExecutionRequest):
    if not ai_client:
        raise HTTPException(status_code=500, detail="AI Client configuration uninitialized on server side.")
        
    session_id = request.session_id
    agent = request.agent_name.lower()
    mode = request.mode.lower()
    query = request.user_query
    current_time = time.time()
    
    is_new_session = False
    if not session_id or session_id.strip() == "" or session_id == "null":
        session_id = "session_" + str(int(current_time))
        is_new_session = True
        words = query.split()
        title = " ".join(words[:4]) + ("..." if len(words) > 4 else "")
        
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        cursor.execute("INSERT INTO chat_sessions (session_id, title, created_at) VALUES (?, ?, ?)", (session_id, title, current_time))
        conn.commit()
        conn.close()

    if agent == "personal":
        base_prime = "You are the Recural Personal Agent—an expert behavioral psychologist."
    elif agent == "business":
        base_prime = "You are the Recural Business Agent—an elite enterprise strategist."
    elif agent == "education":
        base_prime = "You are the Recural Education Agent—a world-class pedagogical processor."
    else:
        base_prime = "You are the Recural Problem Solving Node—a diagnostic engineering engine."

    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        cursor.execute("SELECT role, content FROM chat_messages WHERE session_id = ? ORDER BY id ASC", (session_id,))
        history_rows = cursor.fetchall()
        
        history_context = ""
        for row in history_rows:
            history_context += f"{row[0].upper()}: {row[1]}\n"

        integrated_prompt = f"{base_prime}\n[{mode.upper()} MODE]\n{history_context}USER: {query}\nYear: 2026. Respond comprehensively with zero fluff parameters."
        
        response = ai_client.models.generate_content(model='gemini-2.5-flash', contents=integrated_prompt)
        ai_payload = response.text

        cursor.execute("INSERT INTO chat_messages (session_id, role, content, timestamp, agent_name, mode) VALUES (?, 'user', ?, ?, ?, ?)", 
                       (session_id, query, current_time, agent, mode))
        cursor.execute("INSERT INTO chat_messages (session_id, role, content, timestamp, agent_name, mode) VALUES (?, 'model', ?, ?, ?, ?)", 
                       (session_id, ai_payload, current_time + 1, agent, mode))
        conn.commit()
        conn.close()
        
        return {
            "success": True,
            "session_id": session_id,
            "is_new_session": is_new_session,
            "title": title if is_new_session else "",
            "payload": ai_payload
        }
    except Exception as e:
        error_msg = str(e)
        print(f"\n🚨 [RECURAL AI ENGINE CRASH]: {error_msg}\n")
        if "503" in error_msg or "UNAVAILABLE" in error_msg:
            raise HTTPException(status_code=503, detail="Gemini engines are experiencing traffic spikes. Retry in 5s.")
        raise HTTPException(status_code=500, detail=error_msg)

@app.get("/api/get-sessions")
def get_all_sessions():
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute("SELECT session_id, title FROM chat_sessions ORDER BY created_at DESC")
    rows = cursor.fetchall()
    conn.close()
    return {"sessions": [{"session_id": r[0], "title": r[1]} for r in rows]}

@app.get("/api/get-session-messages/{session_id}")
def get_session_messages(session_id: str):
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute("SELECT role, content FROM chat_messages WHERE session_id = ? ORDER BY id ASC", (session_id,))
    rows = cursor.fetchall()
    conn.close()
    return {"messages": [{"role": r[0], "content": r[1]} for r in rows]}