import os
from dotenv import load_dotenv
from google import genai

load_dotenv()

api_key = os.getenv("GEMINI_API_KEY")

if not api_key:
    print("ERROR: Gemini API key not found.")
else:
    try:
        client = genai.Client(api_key=api_key)

        response = client.models.generate_content(
            model="gemini-3.6-flash",
            contents="Say: Hello AgriMitra!"
        )

        print("Gemini connection successful!")
        print("Gemini response:", response.text)

    except Exception as error:
        print("Gemini connection failed.")
        print("Error:", error)