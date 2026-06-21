\# 🩺 AI-Powered Health Prediction Application



\## Overview



The AI-Powered Health Prediction Application is a full-stack healthcare management system that enables users to store, manage, and analyze patient blood test records. The application combines traditional CRUD operations with Generative AI to provide automated health risk assessments based on patient blood parameters.



The system accepts patient information, stores it in Microsoft SQL Server, and utilizes Google's Gemini API to generate intelligent health remarks based on Glucose, Haemoglobin, and Cholesterol values.



This project demonstrates the integration of Backend Development, Database Management, REST APIs, Artificial Intelligence, Data Validation, and Full-Stack Application Development.



\---



\## Problem Statement



Healthcare professionals often review blood test reports manually to identify potential health risks.



This application automates the initial screening process by:



\* Collecting patient blood test information

\* Storing records securely in a relational database

\* Generating AI-assisted health risk assessments

\* Allowing complete management of patient records through CRUD operations



\---



\## Key Features



\### Patient Record Management



\* Add new patient records

\* View all patient records

\* Edit existing patient information

\* Delete patient records



\### AI-Powered Health Assessment



\* Integration with Google Gemini API

\* Automatic health risk prediction

\* Intelligent remarks generation

\* Real-time analysis based on blood test parameters



\### Data Validation



\* Email format validation

\* Future Date of Birth prevention

\* Numeric validation for blood parameters

\* Required field validation



\### Persistent Data Storage



\* Microsoft SQL Server integration

\* Structured patient database

\* Reliable and scalable storage



\### Interactive Dashboard



\* Clean and responsive user interface

\* Patient ledger view

\* Search functionality

\* AI remarks visualization



\---



\## Technologies Used



\### Backend



\* Python

\* Flask

\* PyODBC



\### Frontend



\* HTML5

\* CSS3

\* JavaScript



\### Database



\* Microsoft SQL Server

\* SQL Server Management Studio (SSMS)



\### Artificial Intelligence



\* Google Gemini API

\* Gemini 2.5 Flash Model



\### Development Tools



\* Visual Studio Code

\* Git

\* GitHub



\---



\## System Architecture



Frontend (HTML/CSS/JavaScript)

↓

Flask Backend

↓

Input Validation

↓

Gemini AI Analysis

↓

Microsoft SQL Server

↓

Patient Records \& AI Remarks



\---



\## Database Design



\### Patients Table



| Column      | Data Type         |

| ----------- | ----------------- |

| PatientID   | INT (Primary Key) |

| FullName    | VARCHAR(100)      |

| DateOfBirth | DATE              |

| Email       | VARCHAR(100)      |

| Glucose     | FLOAT             |

| Haemoglobin | FLOAT             |

| Cholesterol | FLOAT             |

| Remarks     | VARCHAR(MAX)      |



\---



\## AI Prediction Workflow



\### Step 1



User enters:



\* Full Name

\* Date of Birth

\* Email Address

\* Glucose Level

\* Haemoglobin Level

\* Cholesterol Level



\### Step 2



The Flask backend validates the inputs.



\### Step 3



Validated blood parameters are sent to the Gemini API.



\### Step 4



Gemini analyzes the values and predicts possible health risks.



\### Step 5



Generated health remarks are returned to the backend.



\### Step 6



Patient data and AI-generated remarks are stored in SQL Server.



\### Step 7



The result is displayed on the dashboard.



\---



\## Example AI Output



Input:



Glucose: 102.7



Haemoglobin: 10.5



Cholesterol: 167



Generated Remark:



Risk Level: Moderate



Possible Concern:

Pre-diabetes (glucose), Anemia (haemoglobin)



Recommendation:

Consult a healthcare professional for further evaluation and lifestyle guidance.



\---



\## Error Handling



The application includes robust error handling for:



\* Invalid email addresses

\* Future dates of birth

\* Empty mandatory fields

\* Non-numeric blood parameters

\* Database connection failures

\* Gemini API failures

\* API quota limitations



In case of AI service unavailability, the system continues functioning and stores the patient record with an appropriate fallback remark.



\---



\## Project Structure



HealthPredictionApp/



├── app.py



├── requirements.txt



├── Database.sql



├── README.md



│



├── templates/



│ └── index.html



│



├── Static/



│ ├── styles.css



│ └── app.js



\---



\## Installation \& Setup



\### 1. Clone Repository



git clone <repository-url>



cd HealthPredictionApp



\### 2. Create Virtual Environment



python -m venv venv



\### 3. Activate Environment



venv\\Scripts\\activate



\### 4. Install Dependencies



pip install -r requirements.txt



\### 5. Configure SQL Server



Execute Database.sql in SQL Server Management Studio.



\### 6. Configure Gemini API



Add your Gemini API key in app.py.



\### 7. Run Application



python app.py



\### 8. Open Browser



http://127.0.0.1:5000



\---



\## Author



Aditi Toravi



B.E. Automation and Robotics Engineering



KLE Technological University



AI | Computer Vision | Intelligent Systems | Robotics



