from flask import Flask, render_template, jsonify, request
from google import genai
import pyodbc

client = genai.Client(
    api_key="API KEY"
)

app = Flask(__name__)


def generate_health_remark(glucose, haemoglobin, cholesterol):

    prompt = f"""
    Act as a health screening assistant.

    Glucose: {glucose}
    Haemoglobin: {haemoglobin}
    Cholesterol: {cholesterol}

    Provide:

    Risk Level:
    Possible Concern:
    Recommendation:

    Maximum 30 words.
    """

    try:

        response = client.models.generate_content(
            model="gemini-2.5-flash",
            contents=prompt
        )

        return response.text

    except Exception as e:

        print("Gemini Error:", e)

        return "AI analysis currently unavailable"

@app.route('/')
def home():
    return render_template('index.html')

@app.route('/api/patients')
def get_patients():

    conn = get_connection()
    cursor = conn.cursor()

    cursor.execute("SELECT * FROM Patients")

    rows = cursor.fetchall()

    patients = []

    for row in rows:

        patients.append({
            "id": row.PatientID,
            "fullName": row.FullName,
            "dob": str(row.DateOfBirth),
            "email": row.Email,
            "glucose": row.Glucose,
            "haemoglobin": row.Haemoglobin,
            "cholesterol": row.Cholesterol,
            "remarks": row.Remarks
        })

    return jsonify(patients)

def get_connection():
    return pyodbc.connect(
        'DRIVER={ODBC Driver 17 for SQL Server};'
        'SERVER=Srilaxmi\\SQLEXPRESS;'
        'DATABASE=Health;'
        'Trusted_Connection=yes;'
    )

@app.route('/api/patients', methods=['POST'])
def create_patient():

    data = request.get_json()
    from datetime import datetime

    dob = datetime.strptime(
      data['dob'],
      "%Y-%m-%d"
     ).date()

    if dob > datetime.today().date():

      return jsonify({
        "error": "Date of Birth cannot be a future date"
    }), 400

    conn = get_connection()
    cursor = conn.cursor()
    print("Before Gemini")

    remark = generate_health_remark(
    data['glucose'],
    data['haemoglobin'],
    data['cholesterol']
    )

    print("After Gemini")

    cursor.execute("""
    INSERT INTO Patients
    (
        FullName,
        DateOfBirth,
        Email,
        Glucose,
        Haemoglobin,
        Cholesterol,
        Remarks
    )
    VALUES (?, ?, ?, ?, ?, ?, ?)
    """,
    
        data['fullName'],
        data['dob'],
        data['email'],
        data['glucose'],
        data['haemoglobin'],
        data['cholesterol'],
        remark   
    )

    conn.commit() 
    cursor.execute("SELECT @@IDENTITY")
    patient_id = int(cursor.fetchone()[0]) 
    conn.close()

    return jsonify ({
        
       "id": patient_id,
       "fullName": data['fullName'],
       "dob": data['dob'],
       "email": data['email'],
       "glucose": float(data['glucose']),
       "haemoglobin": float(data['haemoglobin']),
       "cholesterol": float(data['cholesterol']),
       "remarks": remark,
       "createdAt": 0
     }), 201

@app.route('/api/patients/<int:id>', methods=['DELETE'])
def delete_patient(id):

    conn = get_connection()
    cursor = conn.cursor()

    cursor.execute(
        "DELETE FROM Patients WHERE PatientID = ?",
        (id,)
    )

    conn.commit()
    conn.close()

    return '', 204
@app.route('/api/patients/<int:id>', methods=['PUT'])
def update_patient(id):

    data = request.get_json()

    conn = get_connection()
    cursor = conn.cursor()

    print("Before Gemini")

    remark = generate_health_remark(
    data['glucose'],
    data['haemoglobin'],
    data['cholesterol']
    )

    print("After Gemini")

    cursor.execute("""
    UPDATE Patients
    SET
        FullName=?,
        DateOfBirth=?,
        Email=?,
        Glucose=?,
        Haemoglobin=?,
        Cholesterol=?,
        Remarks=?          
    WHERE PatientID=?
    """,
    (
        data['fullName'],
        data['dob'],
        data['email'],
        data['glucose'],
        data['haemoglobin'],
        data['cholesterol'],
        remark,
        id
    ))

    conn.commit()
    conn.close()

    return jsonify({
        "id": id,
        "fullName": data['fullName'],
        "dob": data['dob'],
        "email": data['email'],
        "glucose": data['glucose'],
        "haemoglobin": data['haemoglobin'],
        "cholesterol": data['cholesterol'],
        "remarks": remark
    })



if __name__ == '__main__':
    app.run(debug=True)
