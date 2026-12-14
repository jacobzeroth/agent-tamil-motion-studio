import json
from pathlib import Path

p = Path(__file__).resolve().parents[1] / "content" / "demo-storyboard.json"
data = json.loads(p.read_text(encoding="utf-8"))
cues = {
    "hook": ["நீங்க AI-ஐ நிறைய பயன்படுத்தியிருப்பீங்க.", "ஆனா ஒரு AI Agent-ஐ பயன்படுத்தியிருக்கீங்களா?"],
    "definition": ["ஒரு AI Agent-னா சும்மா ஒரு chat window இல்ல.", "அது ஒரு model...", "கூட tools...", "கூட ஒரு loop."],
    "loop": ["அது screen-ஐ observe பண்ணும்.", "think பண்ணும்.", "act பண்ணும்.", "மறுபடியும் repeat பண்ணும்."],
    "compare": ["Chatbot உங்களுக்கு answer சொல்லும்.", "Agent உங்களுக்காக வேலை செய்யும்."],
    "workflow": ["நீங்க ஒரு goal கொடுத்தா,", "அது plan போட்டு,", "browser-ஐ திறந்து,", "search பண்ணி,", "compare பண்ணும்."],
    "practice": ["உதாரணமா, cheapest flight book பண்ண சொன்னா...", "அது flights பார்த்து,", "price compare பண்ணி,", "உங்க approval கேட்டு,", "book பண்ணும்."],
    "tools": ["அதுக்கு browser,", "code,", "files,", "inbox —", "எல்லாமே tools."],
    "guardrails": ["ஆனா இது magic இல்ல.", "தேவைப்பட்டா நிற்கும்.", "கேட்கும்.", "அதுதான் guardrails."],
    "summary": ["Memory...", "tools...", "guardrails.", "இந்த மூணும் சேர்ந்ததுதான் ஒரு AI Agent."],
    "outro": ["Less chat.", "More done.", "அது ஒரு loop."],
}
for scene in data["scenes"]:
    scene["voCues"] = cues[scene["slug"]]
p.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print("added voCues to", len(data["scenes"]), "scenes")
