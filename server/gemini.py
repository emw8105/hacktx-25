"""Stubs and helpers for interacting with Gemini LLM.

This file contains the small async wrapper used by the application. Another
developer can replace the stub implementation with real API calls to Gemini.
"""
import google.generativeai as genai
from PIL import Image
import os
from google.generativeai import types
import asyncio

genai.configure(api_key="AIzaSyDtOC8W0ScCgvs7YtdemV5U2C-OUi7Dyqg")
model = genai.GenerativeModel('gemini-2.0-flash')

async def gemini_analyze_image(image_bytes: bytes, user_prompt: str) -> str:
    """Analyze an image and user prompt and return a text prompt suitable for Lyria.
    
    Replace this stub with real Gemini SDK/HTTP calls. Keep the function async so
    it can perform network requests without blocking the event loop.
    """
    await analyze_image_with_gemini(image_bytes, user_prompt)
    # Simulate a small processing delay
    await asyncio.sleep(0.3)
    hint = "ambient cinematic textures, gentle pads, evolving arpeggios"
    if user_prompt:
        return f"{user_prompt} — {hint}"
    return hint

# lyria api call as well

#gemini img processing
async def analyze_image_with_gemini(image_bytes: bytes, user_prompt: str) -> str:
    try:
        # Load the image
        image_part = types.Part.from_bytes(
            data=image_bytes,
            mime_type='image/jpg',
        )
        
        # Generate the description
        response = model.generate_content(
            ["Please analyze this image and suggest a musical mood and style. Consider: \
             1. The emotional atmosphere (peaceful, dramatic, mysterious, etc.) \
             2. Potential musical genres that would match the scene \
             3. Specific musical elements (tempo, instruments, dynamics) \
             4. Any celestial or astronomical elements that could influence the sound \
             Feel free to use these Instruments: 303 Acid Bass, 808 Hip Hop Beat, Accordion, Alto Saxophone, Bagpipes, Balalaika Ensemble, Banjo, Bass Clarinet, Bongos, Boomy Bass, Bouzouki, Buchla Synths, Cello, Charango, Clavichord, Conga Drums, Didgeridoo, Dirty Synths, Djembe, Drumline, Dulcimer, Fiddle, Flamenco Guitar, Funk Drums, Glockenspiel, Guitar, Hang Drum, Harmonica, Harp, Harpsichord, Hurdy-gurdy, Kalimba, Koto, Lyre, Mandolin, Maracas, Marimba, Mbira, Mellotron, Metallic Twang, Moog Oscillations, Ocarina, Persian Tar, Pipa, Precision Bass, Ragtime Piano, Rhodes Piano, Shamisen, Shredding Guitar, Sitar, Slide Guitar, Smooth Pianos, Spacey Synths, Steel Drum, Synth Pads, Tabla, TR-909 Drum Machine, Trumpet, Tuba, Vibraphone, Viola Ensemble, Warm Acoustic Guitar, Woodwinds. \
             These Music Genres: Acid Jazz, Afrobeat, Alternative Country, Baroque, Bengal Baul, Bhangra, Bluegrass, Blues Rock, Bossa Nova, Breakbeat, Celtic Folk, Chillout, Chiptune, Classic Rock, Contemporary R&B, Cumbia, Deep House, Disco Funk, Drum & Bass, Dubstep, EDM, Electro Swing, Funk Metal, G-funk, Garage Rock, Glitch Hop, Grime, Hyperpop, Indian Classical, Indie Electronic, Indie Folk, Indie Pop, Irish Folk, Jam Band, Jamaican Dub, Jazz Fusion, Latin Jazz, Lo-Fi Hip Hop, Marching Band, Merengue, New Jack Swing, Minimal Techno, Moombahton, Neo-Soul, Orchestral Score, Piano Ballad, Polka, Post-Punk, 60s Psychedelic Rock, Psytrance, R&B, Reggae, Reggaeton, Renaissance Music, Salsa, Shoegaze, Ska, Surf Rock, Synthpop, Techno, Trance, Trap Beat, Trip Hop, Vaporwave, Witch house. \
             And these Moods: Acoustic Instruments, Ambient, Bright Tones, Chill, Crunchy Distortion, Danceable, Dreamy, Echo, Emotional, Ethereal Ambience, Experimental, Fat Beats, Funky, Glitchy Effects, Huge Drop, Live Performance, Lo-fi, Ominous Drone, Psychedelic, Rich Orchestration, Saturated Tones, Subdued Melody, Sustained Chords, Swirling Phasers, Tight Groove, Unsettling, Upbeat, Virtuoso, Weird Noises. \
             Also consider the requests from the {user_prompt}", image_part]
        )
        
        # Return the generated description
        return response.text
    except Exception as e:
        print(f"Error analyzing image with Gemini: {e}")
        return "ambient cinematic textures, gentle pads, evolving arpeggios"