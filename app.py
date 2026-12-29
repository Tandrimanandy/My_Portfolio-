"""Tandrima Nandy - Portfolio backend (Flask + SQLite).
Run:  python app.py   ->  http://127.0.0.1:5000
"""
import os, re, sqlite3
import shutil
import tempfile
from flask import Flask, render_template, request, jsonify, g, abort

BASE = os.path.dirname(os.path.abspath(__file__))
IS_VERCEL = os.environ.get("VERCEL") == "1"


def database_path():
    """Keep local storage persistent; never write into a Vercel deployment."""
    if IS_VERCEL:
        # A separate copy per worker avoids partial-copy races during cold starts.
        # Vercel's temporary directory is writable, but NOT durable message storage.
        runtime_dir = tempfile.mkdtemp(prefix="portfolio-")
        target = os.path.join(runtime_dir, "portfolio.db")
        source = os.path.join(BASE, "portfolio.db")
        if os.path.isfile(source):
            shutil.copyfile(source, target)
        return target
    return os.environ.get("PORTFOLIO_DB_PATH") or os.path.join(BASE, "portfolio.db")


DB_PATH = database_path()
ADMIN_KEY = os.environ.get("ADMIN_KEY")  # disabled unless explicitly configured
app = Flask(__name__)

SCHEMA = """
CREATE TABLE IF NOT EXISTS projects(id INTEGER PRIMARY KEY, name TEXT, description TEXT,
  tech TEXT, features TEXT, live_url TEXT, github_url TEXT, image TEXT, sort INTEGER);
CREATE TABLE IF NOT EXISTS skills(id INTEGER PRIMARY KEY, category TEXT, name TEXT, description TEXT);
CREATE TABLE IF NOT EXISTS timeline(id INTEGER PRIMARY KEY, kind TEXT, title TEXT, place TEXT,
  period TEXT, score TEXT, points TEXT, sort INTEGER);
CREATE TABLE IF NOT EXISTS certificates(id INTEGER PRIMARY KEY, title TEXT, issuer TEXT, kind TEXT,
  date TEXT, credential TEXT, url TEXT);
CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY, name TEXT, email TEXT, message TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP);
"""

# Lists are stored as "a|b|c" strings.
PROJECTS = [
    ("Data Sense AI",
     "An AI-powered platform that automatically analyzes CSV, PDF, and Excel datasets. It cleans data, generates insights, creates interactive visualizations, and includes an AI chatbot to answer questions.",
     "Python|Flask|SQLite|Pandas|NumPy|Matplotlib|Plotly|HTML|CSS",
     "AI Analysis|Dashboard|Data Cleaning|Visualization|Chatbot",
     "https://datasensei-iota.vercel.app/login", "https://github.com/Tandrimanandy/Data_sense_ai",
     "images/data-sense-ai.png", 1),
    ("Symptom Sense AI",
     "An AI healthcare application that analyzes patient symptoms, recommends the appropriate specialist, and automates appointment booking for hospitals and clinics.",
     "Python|Flask|HTML|CSS|JavaScript|SQLite|NLP|Pandas|Plotly",
     "Symptom Analysis|Specialist Recommendation|Appointment Booking|Analytics",
     "https://elite-hit.vercel.app/login", "https://github.com/Tandrimanandy/Elite--hit",
     "images/symptom-sense-ai.png", 2),
    ("PensionAssist",
     "An educational life certificate assistant that checks submissions against demo pensioner records and explains why a certificate was accepted or rejected.",
     "Python|Streamlit|SQLite|Google Gemini",
     "Certificate submission and history|AI pension chatbot|Email notifications",
     "https://life-certificate-aigenai-tn.streamlit.app/", "https://github.com/Tandrimanandy/Life_Certificate_AI_GENai",
     "images/pensionassist/01-dashboard.jpg", 3),
    ("Smart Citizen AI Assistant",
     "A Groq-powered citizen helpdesk that explains utility bills and banking terms, drafts complaints and formal letters, and lets users revisit earlier conversations.",
     "Python|Streamlit|Groq",
     "Service-specific prompts|Streaming responses|Adjustable model settings|Conversation history",
     "https://smart-citizen-ai-assistant-using-groq-tn.streamlit.app/",
     "https://github.com/Tandrimanandy/smart-citizen-ai-assistant-using-GROQ",
     "images/smart-citizen-ai-assistant/01-home.png", 4),
    ("Smart ATS Resume Evaluator",
     "Compares a text-based PDF resume with a job description using Google Gemini. The report estimates how closely the resume matches the role, highlights missing keywords, and suggests relevant edits.",
     "Python|Streamlit|Google Gemini",
     "PDF text extraction|Job match score|Keyword gap analysis|Downloadable JSON report",
     "https://end-to-end-resume-application-tracking-system-ats-tn.streamlit.app/",
     "https://github.com/Tandrimanandy/End-To-End-Resume-Application-Tracking-System-ATS-_Gemini",
     "images/smart-ats-resume-evaluator/01-resume-upload.png", 5),
    ("Nutritionist AI",
     "Upload a meal photo to get a Google Gemini estimate of the calories in each food and the total for the plate."
     "Nutritionist AI is a single-page web application that analyses food images with a multimodal Gemini model. The application identifies the visible food items, estimates the calories for each item, and reports the total. The interface uses a custom yellow and brown theme with animated highlights.Project documentation is organised into the expandable cards below. Select a card to view its contents.",
     "Python|Streamlit|Google Gemini",
     "Meal photo upload and preview|Optional meal question|Itemized calorie estimates",
     "", "https://github.com/Tandrimanandy/Nutritionist-Generative-AI-Doctor-Using-Google-Gemini-Pro-Vision",
     "images/nutritionist-ai/01-meal-upload-and-preview.png", 6),
    ("AI Shopping Cart",
     "Manage a shopping cart, apply coupons, and generate an itemized bill. A Gemini assistant compares products, explains which items drive the total, and builds shopping lists around a budget.",
     "Python|Streamlit|Flask|Google Gemini",
     "Product and quantity management|Coupon billing|Cart analytics|Budget recommendations|Shopping list generation",
     "https://shoppingcart-project-using-list-gemini-python-tn.streamlit.app/",
     "https://github.com/Tandrimanandy/shopping_cart_project_using_List_Gemini_Python",
     "images/ai-shopping-cart/01-shopping-dashboard.png", 7),
    ("Tata Motors Sales Analysis",
     "An Excel-based automotive sales analysis project with an interactive KPI dashboard, model-wise and city-wise reporting, delivery tracking, cost analysis, and presentation-ready insights.",
     "Microsoft Excel|Pivot Tables|Dashboard Design|Data Analysis|Data Visualization",
     "KPI dashboard|Model-wise sales analysis|City-wise revenue insights|Delivery status tracking|Product cost and tax analysis",
     "", "https://github.com/Tandrimanandy/Car-sale-analysis",
     "images/tata-motors-sales-analysis/01-dashboard-overview.png", 8),
]

PROJECT_RESOURCES = {
    "Tata Motors Sales Analysis": [
        ("Excel workbook", "project-assets/tata-motors-sales-analysis/car_sale_final.xlsx"),
        ("Project report (PDF)", "project-assets/tata-motors-sales-analysis/Tata_Motors_ExcelProject_Report.pdf"),
        ("Dashboard presentation (PPTX)", "project-assets/tata-motors-sales-analysis/TATA_Motors_Sales_Dashboard_Presentation.pptx"),
        ("Dashboard presentation (PDF)", "project-assets/tata-motors-sales-analysis/TATA_Motors_Sales_Dashboard_Presentation.pdf"),
        ("Presentation guide", "project-assets/tata-motors-sales-analysis/Tata_Motors_Project_Presentation_guide.docx"),
    ]
}
SKILLS = [
    ("Programming", "Python", "My strongest language: web apps, data work, AI and NLP."),
    ("Programming", "Java", "Basic with OOPs Concepts."),
    ("Programming", "SQL", "Basic with JOIN, 1NF, 2NF Concepts."),
    ("Web", "HTML", "Semantic, accessible page structure."),
    ("Web", "CSS", "Responsive layouts, animations, glassmorphism."),
    ("Web", "JavaScript", "Interactive front-end behaviour."),
    ("Web", "Flask", "Backend APIs and full web apps in Python."),
    ("Database", "SQLite", "Lightweight relational DB used in my Flask projects."),
    ("Database", "Oracle", "Relational database used during my coursework."),
    ("Data & AI", "Pandas", "Data cleaning and analysis."),
    ("Data & AI", "NumPy", "Numerical computing."),
    ("Data & AI", "Matplotlib", "Static charts and plots."),
    ("Data & AI", "Plotly", "Interactive visualizations."),
    ("Data & AI", "NLP", "Text analysis in my healthcare and chatbot projects."),
    ("Data & AI", "Data Mining", "Finding patterns in datasets."),
    ("Cloud & Big Data", "AWS (S3, EC2)", "Storage and compute on AWS."),
    ("Cloud & Big Data", "Cloud Computing", "Cloud fundamentals and deployment."),
    ("Cloud & Big Data", "Big Data", "Large-scale data concepts from my BCA and MCA."),
    ("Cloud & Big Data", "Networking", "Networking fundamentals."),
    ("Apps & Tools", "Kivy / KivyMD", "Cross-platform Python app UIs."),
    ("Apps & Tools", "Jupyter Notebook", "Interactive data exploration."),
    ("Apps & Tools", "Anaconda", "Python environment management."),
    ("Apps & Tools", "Excel", "Spreadsheet analysis with Pivot Tables, XLOOKUP, SUMIFS and COUNTIFS."),
    ("Programming", "C", "Systems programming and memory management."),
    ("Programming", "C++", "Object-oriented programming and standard library algorithms."),
    ("Programming", "TypeScript", "Type-safe JavaScript development."),
    ("Programming", "PowerShell", "Windows scripting and task automation."),
    ("Data & AI", "Generative AI", "Generating content with language models."),
    ("Data & AI", "LangChain", "Connecting language models to data and tools."),
    ("Data & AI", "Google Gemini API", "Integrating Gemini models into applications."),
    ("Data & AI", "OpenAI API", "Building applications with OpenAI models."),
    ("Data & AI", "Ollama", "Running language models locally."),
    ("Data & AI", "Groq", "Low-latency model inference."),
    ("Data & AI", "scikit-learn", "Training and evaluating machine learning models."),
    ("Data & AI", "PyTorch", "Building and training neural networks."),
    ("Data & AI", "Streamlit", "Creating interactive data apps in Python."),
    ("Data & AI", "Power BI", "Building analytical reports and dashboards."),
    ("Data & AI", "Google Analytics", "Analyzing website traffic and user engagement."),
    ("Web", "Tailwind CSS", "Styling responsive interfaces with utility classes."),
    ("Web", "Angular", "Building component-based web applications."),
    ("Web", "Node.js", "Running JavaScript on the server."),
    ("Web", "Express.js", "Routing HTTP requests in Node.js."),
    ("Web", "Django", "Building database-backed Python web applications."),
    ("Web", "FastAPI", "Creating typed Python APIs."),
    ("Web", "Apache Tomcat", "Serving Java web applications."),
    ("Database", "MySQL", "Querying and managing relational data."),
    ("Cloud & Big Data", "Google Cloud (GCP)", "Deploying workloads on Google Cloud."),
    ("Cloud & Big Data", "Azure", "Working with Microsoft cloud services."),
    ("Cloud & Big Data", "Vercel", "Deploying web applications."),
    ("Cloud & Big Data", "Render", "Hosting web services."),
    ("Cloud & Big Data", "Git", "Tracking and merging code changes."),
    ("Cloud & Big Data", "GitHub", "Collaborating on repositories and pull requests."),
    ("Cloud & Big Data", "Apache Maven", "Managing Java builds and dependencies."),
    ("Tools & Design", "Canva", "Designing graphics and presentations."),
    ("Tools & Design", "Adobe", "Creating and editing visual assets."),
    ("Tools & Design", "Jira", "Tracking tasks and issues."),
    ("Tools & Design", "VS Code", "Editing and debugging code."),
    ("Tools & Design", "JetBrains", "Working with integrated development environments."),
    ("Tools & Design", "PyCharm", "Developing and debugging Python projects."),
    ("AI Automation", "RAG", "Retrieval-Augmented Generation: answers grounded in my own documents."),
    ("AI Automation", "n8n", "Workflow automation tool I used to build my RAG agent."),
    ("AI Automation", "Pinecone", "Vector database that stores document embeddings for semantic search."),
    ("AI Automation", "OpenAI Embeddings", "Turns text into number vectors that capture its meaning."),
    ("AI Automation", "AI Agents", "Agents that decide when to search my data and write the reply."),
]
SKILL_WEBSITES = {
    "Python": "https://www.python.org",
    "Java": "https://dev.java",
    "SQL": "https://www.iso.org/standard/76583.html",
    "HTML": "https://html.spec.whatwg.org",
    "CSS": "https://www.w3.org/Style/CSS/",
    "JavaScript": "https://tc39.es/ecma262/",
    "Flask": "https://flask.palletsprojects.com",
    "SQLite": "https://sqlite.org",
    "Oracle": "https://www.oracle.com/database/",
    "Pandas": "https://pandas.pydata.org",
    "NumPy": "https://numpy.org",
    "Matplotlib": "https://matplotlib.org",
    "Plotly": "https://plotly.com/python/",
    "NLP": "https://www.ibm.com/think/topics/natural-language-processing",
    "Data Mining": "https://www.ibm.com/think/topics/data-mining",
    "AWS (S3, EC2)": "https://aws.amazon.com",
    "Cloud Computing": "https://aws.amazon.com/what-is-cloud-computing/",
    "Big Data": "https://www.ibm.com/think/topics/big-data",
    "Networking": "https://www.cisco.com/c/en/us/solutions/small-business/resource-center/networking/networking-basics.html",
    "Kivy / KivyMD": "https://kivymd.readthedocs.io",
    "Jupyter Notebook": "https://jupyter.org",
    "Anaconda": "https://www.anaconda.com",
    "Excel": "https://www.microsoft.com/microsoft-365/excel",
    "C": "https://www.open-std.org/jtc1/sc22/wg14/",
    "C++": "https://isocpp.org",
    "TypeScript": "https://www.typescriptlang.org",
    "PowerShell": "https://learn.microsoft.com/powershell/",
    "Generative AI": "https://ai.google.dev",
    "LangChain": "https://www.langchain.com",
    "Google Gemini API": "https://ai.google.dev/gemini-api/docs",
    "OpenAI API": "https://platform.openai.com/docs/",
    "Ollama": "https://ollama.com",
    "Groq": "https://groq.com",
    "scikit-learn": "https://scikit-learn.org",
    "PyTorch": "https://pytorch.org",
    "Streamlit": "https://streamlit.io",
    "Power BI": "https://www.microsoft.com/power-platform/products/power-bi",
    "Google Analytics": "https://marketingplatform.google.com/about/analytics/",
    "Tailwind CSS": "https://tailwindcss.com",
    "Angular": "https://angular.dev",
    "Node.js": "https://nodejs.org",
    "Express.js": "https://expressjs.com",
    "Django": "https://www.djangoproject.com",
    "FastAPI": "https://fastapi.tiangolo.com",
    "Apache Tomcat": "https://tomcat.apache.org",
    "MySQL": "https://www.mysql.com",
    "Google Cloud (GCP)": "https://cloud.google.com",
    "Azure": "https://azure.microsoft.com",
    "Vercel": "https://vercel.com",
    "Render": "https://render.com",
    "Git": "https://git-scm.com",
    "GitHub": "https://github.com",
    "Apache Maven": "https://maven.apache.org",
    "Canva": "https://www.canva.com",
    "Adobe": "https://www.adobe.com",
    "Jira": "https://www.atlassian.com/software/jira",
    "VS Code": "https://code.visualstudio.com",
    "JetBrains": "https://www.jetbrains.com",
    "PyCharm": "https://www.jetbrains.com/pycharm/",
    "RAG": "https://aws.amazon.com/what-is/retrieval-augmented-generation/",
    "n8n": "https://n8n.io",
    "Pinecone": "https://www.pinecone.io",
    "OpenAI Embeddings": "https://platform.openai.com/docs/guides/embeddings",
    "AI Agents": "https://aws.amazon.com/what-is/ai-agents/",
}

TIMELINE = [
    ("experience", "Web Developer Intern", "Interns Elite, Bangalore", "1 Feb 2023 - 31 Mar 2023", "",
     "Developed backend functionality using Flask|Built the frontend with HTML, CSS and JavaScript|Used SQLite as the database|Built an NLP and Flask-based project and wrote documentation in MS Office, leading to project renewals|Solved major backend issues by breaking the Flask code into smaller modules|Designed the UI/UX and implemented AI features", 1),
    ("education", "Master of Computer Applications (MCA)", "Techno India University", "2024 - 2026", "CGPA 9.09 (top 5% of cohort)",
     "Python|SQL|Flask|Data Engineering", 1),
    ("education", "Bachelor of Computer Applications (BCA)", "Techno India University", "2021 - 2024", "CGPA 8.69 (Bronze Medallist, 2024 batch)",
     "HTML|Big Data|Cloud Computing|Networking", 2),
]
# (title, issuer, kind, date, credential, verify_url)# (title, issuer, kind, date, credential, link)
CERTS = [
    ("Claude Code in Action", "Anthropic", "Certification", "", "",
     "https://verify.skilljar.com/c/ijeyyppcihy3"),
    ("Data Engineering", "AICTE Edu Skills & AWS Academy", "Certification", "Jul - Sep 2025",
     "Certificate ID: e523971eab9117673c92cb1fe416a77e", ""),
    ("SAP S/4 HANA Development", "Techno India University", "Certification", "Aug 2025 - Jan 2026", "",
     "https://drive.google.com/file/d/1jDW7FNM2EWRVFQX7V5mj01p3VHMQ0mI_/view"),
    ("GenAI Powered Data Analytics Job Simulation", "TATA & Forage", "Certification", "Jul 22, 2026",
     "Verification code: 6a60dfeb751457f443d0b5e9",
     "https://www.theforage.com/completion-certificates/ifobHAoMjQs9s6bKS/gMTdCXwDdLYoXZ3wG_ifobHAoMjQs9s6bKS_69b6802977719aa95c09c1fa_1784737884470_completion_certificate.pdf"),
    ("Gen AI Data Analysis", "Anudip Foundation", "Certification", "", "", ""),
    ("Cyber Job Simulation", "Deloitte (via Forage)", "Certification", "Jul 22, 2026",
     "Verification code: 6a60a3409c63ff070bfac0df",
     "https://www.theforage.com/completion-certificates/9PBTqmSxAf6zZTseP/E9pA6qsdbeyEkp3ti_9PBTqmSxAf6zZTseP_69b6802977719aa95c09c1fa_1784718555623_completion_certificate.pdf"),
    ("Data Analytics Job Simulation", "Deloitte (via Forage)", "Certification", "Jul 20, 2026",
     "Verification code: teHm8NwFAFwCQjHWu", ""),
    ("Technology Job Simulation", "Deloitte (via Forage)", "Certification", "Jul 22, 2026",
     "Verification code: 6a6091a19c63ff070bf6460a", ""),
    ("Web Development Internship", "Interns Elite", "Certification", "Feb - Mar 2023",
     "Certificate ID: IT/2023/WD/1103", ""),
    ("GenAI Frontiers: App Development using Gemini", "Google Student Ambassador Program", "Certification",
     "Dec 17, 2025", "", ""),
    ("Introduction to Critical Infrastructure Protection", "OPSWAT Academy", "Certification", "2026",
     "Certificate ID: -F8kSB74xw", "https://learn.opswatacademy.com/certificate/-F8kSB74xw"),
    ("Artificial Intelligence Professional Certificate", "Unified Mentor", "Certification", "Aug 9, 2026", "", ""),
    ("Python Programming Masterclass", "Udemy (Makeintern)", "Certification", "Jul 28, 2024",
     "Certificate no: UC-614449f9-404e-4383-aaa0-acd2c1e75f1b",
     "https://ude.my/UC-614449f9-404e-4383-aaa0-acd2c1e75f1b"),
    ("Become HTML Hero", "Udemy (Makeintern)", "Certification", "Jul 28, 2024",
     "Certificate no: UC-887f68d1-029e-4eff-b52f-d730c4404a02",
     "https://ude.my/UC-887f68d1-029e-4eff-b52f-d730c4404a02"),
    ("Best Team Lead Award", "Technothon 2025", "Achievement", "", "", ""),
    ("3rd Position in BCA (Bronze Medal)", "Techno India University, 2024", "Achievement", "", "", ""),
]


# N8N Agentic AI section: plain-language notes shown above the screenshots.
AI_CONCEPTS = [
    ("RAG", "Retrieval-augmented generation means finding relevant passages in documents and using them to write an answer."),
    ("Chunking", "Chunking splits a document into short passages so the assistant can look up just the part it needs."),
    ("Embeddings", "An embedding represents text as numbers so passages can be compared by meaning."),
    ("Vector database", "A vector database like Pinecone stores embeddings and finds passages similar in meaning to a question."),
    ("AI Agent", "An AI agent chooses when to use a tool, such as searching a policy before answering."),
    ("Grounded answers", "A grounded answer is supported by the source text. If the policy does not cover a question, the assistant says so."),
]
AI_FLOWS = [
    ("Ingest a document", "Google Drive file|Default Data Loader|Text Splitter|OpenAI Embeddings|Pinecone Vector Store"),
    ("Answer a question", "Chat message|AI Agent|Pinecone search|OpenAI Chat Model|Answer"),
]
AI_IMAGE_EXPLANATIONS = [
    "The ingestion workflow receives a document and sends it through the preparation steps that make it searchable.",
    "Pinecone is configured as the vector store: document chunks and their embeddings are written to the index here.",
    "The n8n canvas connects the chat trigger, AI Agent, Pinecone search tool and language model into one workflow.",
    "The assistant returns a grounded answer from the retrieved policy content instead of guessing beyond the source.",
    "This run shows the agent actively processing a question and calling the tools it needs.",
    "The retrieval step finds the most relevant document chunks for the user's question.",
    "Execution logs make each node's input, output and timing visible for debugging and trust.",
    "The completed workflow confirms that ingestion, retrieval and answer generation finished successfully.",
]


def get_db():
    if "db" not in g:
        g.db = sqlite3.connect(DB_PATH)
        g.db.row_factory = sqlite3.Row
    return g.db


@app.teardown_appcontext
def close_db(_):
    d = g.pop("db", None)
    if d:
        d.close()


def init_db():
    con = sqlite3.connect(DB_PATH)
    # Serialize schema checks and seed reads across simultaneous Flask workers.
    con.executescript("BEGIN IMMEDIATE;\n" + SCHEMA)
    # Databases created before the date/credential/url columns existed get them added here.
    have = {r[1] for r in con.execute("PRAGMA table_info(certificates)")}
    for col in ("date", "credential", "url"):
        if col not in have:
            con.execute(f"ALTER TABLE certificates ADD COLUMN {col} TEXT DEFAULT ''")
    existing_projects = {row[0] for row in con.execute("SELECT name FROM projects")}
    missing_projects = [project for project in PROJECTS if project[0] not in existing_projects]
    con.executemany("INSERT INTO projects(name,description,tech,features,live_url,github_url,image,sort) VALUES(?,?,?,?,?,?,?,?)", missing_projects)
    con.execute("DELETE FROM skills WHERE category='Web' AND name='React'")
    con.execute("UPDATE skills SET description=? WHERE category='Apps & Tools' AND name='Excel' AND description='Spreadsheet analysis.'",
                (next(desc for cat, name, desc in SKILLS if name == "Excel"),))
    if not con.execute("SELECT 1 FROM skills").fetchone():
        con.executemany("INSERT INTO skills(category,name,description) VALUES(?,?,?)", SKILLS)
    # Backfill skills added after an existing portfolio database was created.
    existing_skills = {(r[0], r[1]) for r in con.execute("SELECT category,name FROM skills")}
    missing_skills = [s for s in SKILLS if (s[0], s[1]) not in existing_skills]
    if missing_skills:
        con.executemany("INSERT INTO skills(category,name,description) VALUES(?,?,?)", missing_skills)
    if not con.execute("SELECT 1 FROM timeline").fetchone():
        con.executemany("INSERT INTO timeline(kind,title,place,period,score,points,sort) VALUES(?,?,?,?,?,?,?)", TIMELINE)
    if not con.execute("SELECT 1 FROM certificates").fetchone():
        con.executemany("INSERT INTO certificates(title,issuer,kind,date,credential,url) VALUES(?,?,?,?,?,?)", CERTS)
    con.commit()
    con.close()


def gallery(name):
    """Screenshots = every image inside static/images/<project-name-slug>/ (sorted by file name)."""
    slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    folder = os.path.join(BASE, "static", "images", slug)
    if not os.path.isdir(folder):
        return []
    files = sorted(f for f in os.listdir(folder) if f.lower().endswith((".png", ".jpg", ".jpeg", ".webp")) and os.path.isfile(os.path.join(folder, f)))
    return [{"src": f"images/{slug}/{f}",
             "cap": re.sub(r"^\d+-", "", os.path.splitext(f)[0]).replace("-", " ").capitalize()} for f in files]



CERT_IMG_DIR = os.path.join(BASE, "static", "certificates")


def cert_slug(title):
    """'Cyber Job Simulation' -> 'cyber-job-simulation'"""
    return re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")


def cert_image(title):
    """Picture of a certificate, found by its title. Returns '' if no picture is saved."""
    slug = cert_slug(title)
    for ext in (".png", ".jpg", ".jpeg", ".webp"):
        if os.path.isfile(os.path.join(CERT_IMG_DIR, slug + ext)):
            return f"certificates/{slug}{ext}"
    return ""

@app.route("/")
def index():
    db = get_db()
    skills = {}
    for s in db.execute("SELECT * FROM skills ORDER BY id"):
        skills.setdefault(s["category"], []).append(s)
    return render_template(
        "index.html",
        projects=[dict(r, gallery=gallery(r["name"]), resources=PROJECT_RESOURCES.get(r["name"], [])) for r in db.execute("SELECT * FROM projects ORDER BY sort")],
        skills=skills,
        skill_websites=SKILL_WEBSITES,
        experience=db.execute("SELECT * FROM timeline WHERE kind='experience' ORDER BY sort").fetchall(),
        education=db.execute("SELECT * FROM timeline WHERE kind='education' ORDER BY sort").fetchall(),
        certs=[dict(c, image=cert_image(c["title"])) for c in db.execute("SELECT * FROM certificates ORDER BY id")],
        ai_gallery=gallery("N8N Agentic AI"),
        ai_image_explanations=AI_IMAGE_EXPLANATIONS,
        concepts=AI_CONCEPTS,
        flows=AI_FLOWS,
        contact_by_email=IS_VERCEL,
    )


@app.route("/api/contact", methods=["POST"])
def contact():
    data = request.get_json(silent=True) or {}
    if not isinstance(data, dict) or any(
        not isinstance(data.get(field, ""), str) for field in ("name", "email", "message")
    ):
        return jsonify(ok=False, error="Enter text for your name, email and message."), 400
    name = (data.get("name") or "").strip()
    email = (data.get("email") or "").strip()
    msg = (data.get("message") or "").strip()
    if not name or not msg or not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
        return jsonify(ok=False, error="Enter your name, a valid email and a message."), 400
    if len(name) > 100 or len(email) > 150 or len(msg) > 2000:
        return jsonify(ok=False, error="One of the fields is too long."), 400
    if IS_VERCEL:
        return jsonify(ok=False, error="Please email nandytandrima@gmail.com. This site does not store messages."), 503
    db = get_db()
    db.execute("INSERT INTO messages(name,email,message) VALUES(?,?,?)", (name, email, msg))
    db.commit()
    return jsonify(ok=True)


@app.route("/admin/messages")
def admin_messages():
    """View saved messages using the configured ADMIN_KEY."""
    if not ADMIN_KEY or request.args.get("key") != ADMIN_KEY:
        abort(403)
    rows = get_db().execute("SELECT * FROM messages ORDER BY id DESC").fetchall()
    return jsonify([dict(r) for r in rows])


@app.template_filter("split")
def split_filter(v):
    return [x for x in (v or "").split("|") if x]


init_db()

if __name__ == "__main__":
    app.run(debug=os.environ.get("FLASK_DEBUG") == "1")
