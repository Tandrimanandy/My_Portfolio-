"""Copy certificate pictures into static/certificates/ so the site can show them.
Run from the project folder:  python copy_cert_images.py
"""
import os
import shutil
import app

SRC_DIR = os.path.join(app.BASE, "Certificates")
DST_DIR = app.CERT_IMG_DIR

# Certificate title (must match CERTS in app.py) -> picture file inside the Certificates folder
PICTURES = {
    "Claude Code in Action": "Claude code in Action_Certificate_.jpg",
    "Data Engineering": "AWS Data Engineering.png",
    "SAP S/4 HANA Development": "HANA4_SAP.png",
    "Cyber Job Simulation": "cyber deloitte certification_page-0001.jpg",
    "Data Analytics Job Simulation": "Deloitte Data Analysis Certifiaction_page-0001.jpg",
    "Technology Job Simulation": "Technology Certifiaction Deloitte_page-0001.jpg",
    "Web Development Internship": "Internship InternsElite.png",
    "GenAI Frontiers: App Development using Gemini": "GENAI Certificate.png",
    "Introduction to Critical Infrastructure Protection": "introduction_to_cip_certificate.png",
    "Artificial Intelligence Professional Certificate": "Tandrima Nandy_AI_Unified_Certificate.jpg",
    "Python Programming Masterclass": "Udemy Python.png",
    "Become HTML Hero": "Udemy_HTML.png",
}

os.makedirs(DST_DIR, exist_ok=True)
for title, filename in PICTURES.items():
    src = os.path.join(SRC_DIR, filename)
    if not os.path.isfile(src):
        print("NOT FOUND:", filename)
        continue
    ext = os.path.splitext(filename)[1].lower()
    dst = os.path.join(DST_DIR, app.cert_slug(title) + ext)
    shutil.copyfile(src, dst)
    print("Copied:", os.path.basename(dst))