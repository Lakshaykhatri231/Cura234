Build **Cura**, a complete, premium healthcare SaaS website and functional doctor's workspace.

Follow brief2motion's complete Site Mode workflow.

## PRODUCT OVERVIEW

Cura is a voice-first clinical documentation platform for Indian doctors.

It has two main parts:

1. Public homepage (`/`)
2. Doctor's workspace (`/app`)

There is no login. Clicking Enter Cura takes the doctor directly to the workspace.

## MAIN SCREENS

Treat the following as the core product requirements. You have creative freedom over their layouts, visual treatments, components and interactions.

### 1. Homepage (/)
- Hero: "Less time documenting. More time caring."
- Animated Hinglish consultation preview transforming speech into clinical notes.
- Capabilities: Voice consultations, History Assistant, Structured Notes, Prescription Drafts.
- How it works: Speak → Structure → Review → Approve.
- Unified patient records and searchable medical timeline.
- Clinical safety and doctor approval messaging.
- About, CTA and footer.

### 2. Overview (/app)
- Doctor greeting and date.
- New Consultation.
- Patient search.
- Four dashboard statistics.
- Continue unfinished consultation banner.
- Recent patients and consultations.

### 3. Patient Directory (/app/patients)
- Searchable patient list.
- Patient ID, age, sex, conditions, allergies and last visit.
- Add Patient form.

### 4. Patient Profile (/app/patients/:id)
- Patient information, allergies, medicines and vitals.
- Start Consultation.
- History Assistant with typed and voice queries.
- Answers with charts, tables and clickable medical sources.
- Timeline, Consultations, Prescriptions, Labs and Vitals tabs.

### 5. New Consultation (/app/consultations/new)
- Select existing patient or add new patient.
- Start consultation.

### 6. Live Consultation (/app/consultations/:id)
- Large microphone and recording controls.
- Spacebar recording shortcut.
- Live sound-level meter.
- English, Hindi and Hinglish selection.
- Doctor/patient speaker tagging.
- Editable live transcript.
- Automatically extracted clinical information.
- Patient context panel.
- Sample Hinglish demo transcript.
- End consultation and processing progress.

### 7. Clinical Notes Review
Eight editable sections:
- Chief complaint
- History of present illness
- Past history
- Examination
- Assessment
- Plan
- Advice
- Follow-up

Include source labels: From consultation, From records, Needs review and Missing.

CTA: Generate Prescription Draft.

### 8. Prescription Review (/app/consultations/:id/prescription)
- Draft status.
- View/Edit modes.
- Missing dose, frequency and duration flags.
- Allergy checks.
- Block approval when required information is missing.
- Doctor acknowledgement and confirmation.

CTA: Approve & Save Prescription.

### 9. Final Prescription (/app/prescriptions/:id)
- Success banner.
- Printable professional letterhead.
- Doctor and patient details.
- Diagnosis, medicines, tests, advice and follow-up.
- Print, Download PDF and Back to Patient Profile.
- Add approved prescription to patient timeline.

### Workspace-wide elements
- Sidebar: Overview, Patients, New Consultation.
- Demo data indicator.
- Doctor name.
- Reset demo data.
- Back to website.
- Mobile navigation.
- Custom 404 page.

## DESIGN DIRECTION

Create a sophisticated, premium healthcare SaaS experience.

The product should feel:
- Calm
- Trustworthy
- Modern
- Precise
- Intelligent
- Professional

Avoid generic healthcare templates, excessive gradients, unnecessary glassmorphism and repetitive dashboard cards.

The homepage should be visually engaging and expressive.

The workspace should be minimal, functional and exceptionally easy to navigate.

Give particular design attention to the Live Consultation and Prescription Review screens.

## ANIMATION DIRECTION

Create a cohesive animation system across the entire product.

Homepage:
- Animated hero.
- Speech-to-note transformation.
- Smooth scroll reveals.
- Interactive sections.
- Subtle parallax.

Workspace:
- Smooth transitions.
- Animated statistics.
- Interactive components.
- Refined hover states.
- Smooth tab and modal transitions.

Live Consultation:
- Animated microphone.
- Audio-reactive sound visualisation.
- Progressive transcript appearance.
- Clinical information appearing as the doctor speaks.

Prescription:
- Clear draft-to-approved transition.
- Animated validation.
- Prominent safety flags.
- Refined approval confirmation.

Use existing high-quality components from Aceternity UI, Magic UI, React Bits, Animate UI and 21st.dev where appropriate.

Use GSAP and Motion where suitable. Follow good animation principles and avoid unnecessary motion.

## FUNCTIONAL REQUIREMENTS

- Every main route must work.
- All primary buttons must have functional behaviour.
- Use realistic fictional Indian patient data.
- Support English, Hindi and Hinglish demonstrations.
- Patient search and filtering must work.
- Notes must be editable.
- Prescription validation must work.
- Approval must generate a final prescription.
- Approved prescriptions must appear in patient timelines.
- Provide persistent demo data where appropriate.
- No authentication or login.

Never invent missing clinical details, automatically complete missing medication instructions or bypass doctor approval.

Clearly distinguish simulated AI processing from actual functionality.

## IMPLEMENTATION WORKFLOW

Follow brief2motion Site Mode.

1. Inspect the existing repository.
2. Discover and define the product requirements.
3. Establish content and routes.
4. Create wireframes and design tokens.
5. Define the complete visual identity.
6. Plan the motion system.
7. Implement all pages and components.
8. Run the application.
9. Inspect every major screen in a real browser.
10. Fix visual, responsive and functional issues.
11. Verify the complete patient-to-prescription workflow.

Do not start coding before establishing the design direction.

Do not stop after building the homepage.

The deliverable is the complete Cura website and doctor's workspace.

**FINAL QUALITY BAR:** Make Cura look and feel like a professionally designed, premium healthcare technology product, not an AI-generated dashboard template.
