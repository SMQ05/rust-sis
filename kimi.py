import requests
import json
import os

# --- CONFIGURATION ---
invoke_url = "https://integrate.api.nvidia.com/v1/chat/completions"
# YOUR API KEY
api_key = "Bearer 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"

headers = {
    "Authorization": api_key,
    "Accept": "text/event-stream"
}

conversation_history = [
    {"role": "system", "content": "You are Kimi, an AI coding agent. You can read code provided by the user."}
]

print("--- Kimi Agent (Type '/read filename.py' to load a file) ---")

while True:
    try:
        user_input = input("\nYou: ")
        if user_input.lower() in ["quit", "exit"]:
            break
        
        # --- AGENT CAPABILITY: FILE READING ---
        if user_input.startswith("/read "):
            filename = user_input.split(" ", 1)[1].strip()
            if os.path.exists(filename):
                try:
                    with open(filename, "r") as f:
                        file_content = f.read()
                    # We format the file content so Kimi understands it
                    formatted_message = f"I am uploading the file '{filename}'. Here is the content:\n\n```\n{file_content}\n```\n\nPlease analyze this."
                    print(f"✅ System: File '{filename}' loaded into memory.")
                    
                    # We send this automatically to Kimi
                    user_input = formatted_message 
                except Exception as e:
                    print(f"❌ Error reading file: {e}")
                    continue
            else:
                print(f"❌ Error: File '{filename}' not found.")
                continue

        # Add to history
        conversation_history.append({"role": "user", "content": user_input})

        payload = {
            "model": "moonshotai/kimi-k2.5",
            "messages": conversation_history,
            "max_tokens": 16384,
            "temperature": 1.00,
            "top_p": 1.00,
            "stream": True
        }

        print("Kimi: ", end="", flush=True)
        
        response = requests.post(invoke_url, headers=headers, json=payload)
        ai_full_response = ""

        # Stream response
        for line in response.iter_lines():
            if line:
                decoded_line = line.decode("utf-8")
                if decoded_line.startswith("data: "):
                    json_str = decoded_line[6:]
                    if json_str.strip() == "[DONE]":
                        break
                    try:
                        data = json.loads(json_str)
                        delta = data['choices'][0]['delta']
                        if 'content' in delta:
                            content_chunk = delta['content']
                            print(content_chunk, end="", flush=True)
                            ai_full_response += content_chunk
                    except:
                        pass
        
        conversation_history.append({"role": "assistant", "content": ai_full_response})
        print() 
        
    except KeyboardInterrupt:
        break