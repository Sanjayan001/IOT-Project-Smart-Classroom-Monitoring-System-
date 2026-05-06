from fastapi import FastAPI
from pydantic import BaseModel
import joblib
import pandas as pd
import firebase_admin
from firebase_admin import credentials, db
from datetime import datetime
import requests # NEW: Required for Telegram API

app = FastAPI(title="SmartClass IoT Backend")

# --- TELEGRAM CONFIGURATION ---
# (Remember to use /revoke in BotFather after your evaluation is graded to secure your bot!)
TELEGRAM_BOT_TOKEN = "8761908783:AAFJwtTZf7xd8BgnANPq6BdTTPIR7K1djIA"
TELEGRAM_CHAT_ID = "8759070018"

def send_telegram_alert(message: str):
    """Helper function to push alerts to your phone"""
    url = f"https://api.telegram.org/bot{TELEGRAM_BOT_TOKEN}/sendMessage"
    payload = {
        "chat_id": TELEGRAM_CHAT_ID,
        "text": message,
        "parse_mode": "Markdown"
    }
    try:
        requests.post(url, json=payload, timeout=5)
        print("Telegram alert pushed successfully.")
    except Exception as e:
        print(f"Failed to send Telegram alert: {e}")

# Initialize Firebase
try:
    cred = credentials.Certificate("firebase-credentials.json")
    firebase_admin.initialize_app(cred, {
        'databaseURL': 'https://smart-classroom-f5a01-default-rtdb.asia-southeast1.firebasedatabase.app/'
    })
    print("Firebase Admin connected.")
except Exception as e:
    print(f"Firebase Init Error: {e}")

# Load the Multi-Model Pipeline
print("Loading ML Pipeline...")
pipeline = joblib.load('smartclass_ml_pipeline.pkl')
iso_forest = pipeline['anomaly']
kmeans = pipeline['clustering']
dt_classifier = pipeline['thresholds']

class SensorData(BaseModel):
    classroom_id: str
    timestamp: str
    air: float
    temperature: float
    humidity: float
    light: float
    students: int
    motion: int

@app.post("/api/v1/sensors/ingest")
async def ingest_data(data: SensorData):
    # Format for the ML Models
    df = pd.DataFrame([{
        'air_quality': data.air,
        'temperature_c': data.temperature,
        'humidity_percent': data.humidity,
        'light_lux': data.light,
        'students': data.students,
        'motion_numeric': data.motion
    }])
    
    # 1. Anomaly Detection execution
    prediction = iso_forest.predict(df)[0]
    is_anomaly = True if prediction == -1 else False
    
    # 2. Behavior Pattern execution
    cluster_id = int(kmeans.predict(df)[0])
    
    # 3. Learned Threshold Alert execution
    ml_recommendation = dt_classifier.predict(df)[0]

    # --- CHECK FOR CRITICAL ALERTS ---
    is_critical_physical = False
    critical_reasons = []
    
    if data.air > 200:
        is_critical_physical = True
        critical_reasons.append(f"AQI is severely elevated ({data.air})")
    if data.temperature > 28.0:
        is_critical_physical = True
        critical_reasons.append(f"Temperature is critically high ({data.temperature}°C)")

    # --- TRIGGER PHONE ALERTS ---
    # 1. Trigger if physical danger exists
    if is_critical_physical:
        alert_msg = f"🚨 *CRITICAL ALERT: SmartClass 01* 🚨\n\nImmediate attention required:\n- " + "\n- ".join(critical_reasons)
        send_telegram_alert(alert_msg)
    
    # 2. Trigger if an ML Anomaly is found (but no physical danger)
    elif is_anomaly:
        alert_msg = f"⚠️ *ML WARNING: SmartClass 01* ⚠️\n\nThe AI Pipeline detected an unusual environmental signature.\n*System Output:* {ml_recommendation}"
        send_telegram_alert(alert_msg)

    # Construct final insight for the Dashboard
    if is_anomaly:
        final_insight = f"ANOMALY DETECTED. System State: {ml_recommendation}"
    else:
        final_insight = f"Environment Status: {ml_recommendation}"

    # Build Final Analytics Payload
    processed_payload = data.dict()
    processed_payload['is_anomaly'] = is_anomaly
    processed_payload['behavior_cluster'] = cluster_id
    processed_payload['recommendation'] = final_insight
    processed_payload['server_timestamp'] = datetime.now().isoformat()

    # Push to Firebase
    try:
        ref = db.reference(f'/analytics/{data.classroom_id}')
        ref.push(processed_payload)
    except Exception as e:
        print(f"Firebase Push Error: {e}")

    return {"status": "success", "analytics": processed_payload}