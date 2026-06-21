CREATE TABLE Patients
(
    PatientID INT IDENTITY(1,1) PRIMARY KEY,

    FullName VARCHAR(100) NOT NULL,

    DateOfBirth DATE NOT NULL,

    Email VARCHAR(100) NOT NULL,

    Glucose FLOAT NOT NULL,

    Haemoglobin FLOAT NOT NULL,

    Cholesterol FLOAT NOT NULL,

    Remarks VARCHAR(MAX)
);

SELECT * FROM Patients;
SELECT @@SERVERNAME;
SELECT
PatientID,
Glucose,
Haemoglobin,
Cholesterol,
Remarks
FROM Patients