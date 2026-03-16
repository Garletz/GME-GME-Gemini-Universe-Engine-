import logging
import asyncio
import os

logger = logging.getLogger("dataverse-narrator")

class NarratorAgent:
    """
    Narrator Agent using Vertex AI Live API or Standard Gemini as fallback.
    It takes the Architect's thought and actions and produces a 1 sentence vivid narration.
    """
    def __init__(self):
        # Determine if we should use full Vertex AI Live API via WebSockets or just an async call
        # For simplicity and robustness in this service, we will use an async call to Gemini Flash
        # to generate the narration text. (The actual WebSocket streaming audio Live API
        # is handled by the Node.js gateway if the client connects to it).
        
        from google import genai
        api_key = os.getenv("GOOGLE_API_KEY") or os.getenv("VITE_GEMINI_API_KEY")
        if not api_key:
            self.client = genai.Client()
        else:
            self.client = genai.Client(api_key=api_key)
            
        self.model_name = "gemini-3.1-flash-lite-preview"
        self.sys_prompt = "You are the Omni-Narrator of DataVerse. Summarize what the Architect is building in a vivid single sentence, present tense. No markdown."

    async def narrate(self, thought: str, actions: list[dict]) -> str:
        """
        Generates the narration asynchronously.
        """
        if not thought and not actions:
            return ""
            
        try:
            prompt = f"Architect thought: '{thought}'\nActions taken: {actions}"
            
            # Since standard genai SDK generate_content is synchronous, we wrap it
            # or use async version if available. Since we're in asyncio, we can defer to thread.
            loop = asyncio.get_running_loop()
            
            from google.genai import types
            config = types.GenerateContentConfig(
                system_instruction=self.sys_prompt,
                temperature=0.6,
                max_output_tokens=100
            )
            
            def do_call():
                return self.client.models.generate_content(
                    model=self.model_name,
                    contents=prompt,
                    config=config
                )
                
            response = await loop.run_in_executor(None, do_call)
            return response.text.replace("\n", " ").strip()
            
        except Exception as e:
            logger.error(f"Narrator generation error: {e}")
            return f"{thought[:50]}..."
