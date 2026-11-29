# Sitemap: Cura

_Generated from routes.json by build_sitemap.mjs. Edit routes.json, not this file._

- **Cura: less time documenting, more time caring** `/` (home, landing): primary action: Enter Cura; links to: overview
  - **Overview Â· Cura** `/app/` (overview, workspace, not indexed): primary action: New consultation; links to: patients, consult-new, consult-live, patient
    - **Patients Â· Cura** `/app/patients/` (patients, workspace, not indexed): primary action: Add patient; links to: patient
      - **Ramesh Sharma Â· Cura** `/app/patients/CUR-1042/` (patient, workspace, not indexed): primary action: Start consultation; links to: consult-live, prescription
        - **Live consultation Â· Cura** `/app/consultations/CON-2000/` (consult-live, workspace, not indexed): primary action: End consultation; links to: consult-notes
          - **Clinical notes Â· Cura** `/app/consultations/CON-2001/notes/` (consult-notes, workspace, not indexed): primary action: Generate prescription draft; links to: consult-rx
            - **Prescription review Â· Cura** `/app/consultations/CON-2001/prescription/` (consult-rx, workspace, not indexed): primary action: Approve & save prescription; links to: prescription
        - **Prescription Â· Cura** `/app/prescriptions/RX-3001/` (prescription, workspace, not indexed): primary action: Print; links to: patient
    - **New consultation Â· Cura** `/app/consultations/new/` (consult-new, workspace, not indexed): primary action: Start consultation; links to: consult-live
