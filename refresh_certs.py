import sqlite3
import app

# Catch links typed into the wrong column (date = 4th value, credential = 5th value).
for row in app.CERTS:
    for value in row[3:5]:
        if value.startswith("http"):
            print(f"WARNING: link in the wrong column for '{row[0]}'. Move it to the last value.")

con = sqlite3.connect(app.DB_PATH)
con.execute("DELETE FROM certificates")
con.executemany(
    "INSERT INTO certificates(title,issuer,kind,date,credential,url) VALUES(?,?,?,?,?,?)",
    app.CERTS,
)
con.commit()
con.close()
print("Certificates refreshed:", len(app.CERTS))