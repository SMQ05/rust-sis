
import sys
import requests
import json
import os

# Configuration
API_URL = "https://integrate.api.nvidia.com/v1/chat/completions"
API_KEY = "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"  # Provided by user
MODEL = "moonshotai/kimi-k2.5"

def chat_with_kimi(prompt, stream=True):
    headers = {
        "Authorization": f"Bearer {API_KEY}",
        "Accept": "text/event-stream" if stream else "application/json",
        "Content-Type": "application/json"
    }

    payload = {
        "model": MODEL,
        "messages": [{"role": "user", "content": prompt}],
        "max_tokens": 16384,
        "temperature": 1.00,
        "top_p": 1.00,
        "stream": stream,
        "chat_template_kwargs": {"thinking": True},
    }

    try:
        response = requests.post(API_URL, headers=headers, json=payload, stream=stream)
        response.raise_for_status()

        if stream:
            print(f"[{MODEL}]: ", end="", flush=True)
            for line in response.iter_lines():
                if line:
                    decoded = line.decode("utf-8")
                    if decoded.startswith("data: "):
                        data = decoded[6:]
                        if data == "[DONE]":
                            break
                        try:
                            json_data = json.loads(data)
                            content = json_data['choices'][0]['delta'].get('content', '')
                            print(content, end="", flush=True)
                        except json.JSONDecodeError:
                            pass
            print() # Newline at end
        else:
            data = response.json()
            print(json.dumps(data, indent=2))

    except Exception as e:
        print(f"Error communicating with API: {e}")

def main():
    if len(sys.argv) > 1:
        # Prompt from arguments
        prompt = " ".join(sys.argv[1:])
        chat_with_kimi(prompt)
    else:
        # Interactive mode
        print(f"--- Kimi CLI ({MODEL}) ---")
        print("Type 'exit' or 'quit' to stop.")
        while True:
            try:
                user_input = input("\nYou: ")
                if user_input.lower() in ['exit', 'quit']:
                    break
                if not user_input.strip():
                    continue
                chat_with_kimi(user_input)
            except KeyboardInterrupt:
                print("\nExiting...")
                break

if __name__ == "__main__":
    main()
