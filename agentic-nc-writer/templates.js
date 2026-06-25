/* Preset Scenario Data Templates (Input fields and Mock Outputs for Offline Simulation) */
export const SCENARIOS = {
    "scenario-1": {
        batch: "BCH-9942",
        facility: "Memphis-DC",
        severity: "Major",
        manager: "John Doe",
        rawText:
            "Batch BCH-9942 temperature fell to 118C instead of 121C for 7 mins during sterilization cycle because of a pressure valve leak. Operator quarantined the autoclave load.",
    },
    "scenario-2": {
        batch: "NVR-382",
        facility: "Basel-Line 2",
        severity: "Critical",
        manager: "John Doe",
        rawText:
            "Environmental monitoring detected active CFU count of 12 in Grade B filling line 2 (SOP limit is 5 CFU). Halted operations on batch NVR-382.",
    },
    "scenario-3": {
        batch: "NVR-8821",
        facility: "Basel-Packaging",
        severity: "Minor",
        manager: "John Doe",
        rawText:
            "Packaging line check found 12% of vials had misaligned labels for batch NVR-8821. Switched labeler sensor to manual.",
    },
};

export const MOCK_OUTPUTS = {
    "scenario-1": {
        batch: "BCH-9942",
        facility: "Memphis-DC",
        severity: "Major",
        manager: "John Doe",
        rawText:
            "Batch BCH-9942 temperature fell to 118C instead of 121C for 7 mins during sterilization cycle because of a pressure valve leak. Operator quarantined the autoclave load.",
        title: "Autoclave Chamber Temperature Deviation & Valve Leak",
        recordId: "NC-2026-9942",
        eventSummary:
            "During the sterilization cycle of batch BCH-9942, the autoclave chamber temperature fell to 118°C instead of the required 121°C. This temperature drop lasted for 7 minutes, violating the standard operation cycle parameter of 121°C minimum. The operator observed a physical pressure valve leak and quarantined the autoclave load.",
        containment:
            "The operator immediately quarantined the affected autoclave load, halted the cycle, and initiated an emergency request for maintenance to repair the leaking pressure valve.",
        date: "June 25, 2026",
        whys: [
            {
                num: "Why 1",
                text: "Autoclave chamber temperature fell to 118°C instead of the required 121°C for 7 minutes.",
                isRoot: false,
            },
            {
                num: "Why 2",
                text: "Steam pressure in the chamber decreased during the sterilization cycle.",
                isRoot: false,
            },
            {
                num: "Why 3",
                text: "A physical leak occurred at the autoclave pressure control valve seal.",
                isRoot: false,
            },
            {
                num: "Why 4",
                text: "The pressure control valve's internal elastomeric seal had degraded over extended use.",
                isRoot: false,
            },
            {
                num: "Why 5",
                text: "The autoclave preventive maintenance SOP-402 scheduling is calendar-based (annual) rather than usage-based, leading to premature elastomer wear and failure between maintenance windows.",
                isRoot: true,
            },
        ],
        ca: [
            {
                id: "CA-1",
                title: "Discard Quarantined Autoclave Load",
                desc: "Formally reject and discard the quarantined autoclave load of batch BCH-9942 due to failure to meet the minimum sterilization parameters.",
                owner: "QA Lead",
            },
            {
                id: "CA-2",
                title: "Replace Valve Seal and Calibrate Sensors",
                desc: "Replace the degraded pressure control valve seal, perform leak testing, and recalibrate the autoclave temperature sensors.",
                owner: "Maintenance Tech",
            },
        ],
        pa: [
            {
                id: "PA-1",
                title: "Revise Autoclave Maintenance SOP scheduling",
                desc: "Revise SOP-402 (Autoclave Maintenance) to transition from annual calendar checks to cycle-count based preventative maintenance (every 100 cycles) to prevent run-to-failure scenarios.",
                owner: "Facilities Manager",
            },
            {
                id: "PA-2",
                title: "Implement Digital Cycle Counter Logs",
                desc: "Install and configure a digital cycle-counter log on all autoclave units to track usage and automatically flag service limits.",
                owner: "Calibration Lead",
            },
        ],
        auditScore: "98%",
        sops: [
            {
                code: "SOP-402",
                title: "Autoclave Maintenance & Calibration",
                status: "pass",
                log: "The proposed corrective actions address the physical valve leak, and the preventive action to transition to cycle-count based maintenance directly prevents the systemic issue.",
                quote: "Section 4.2: Critical parts including chamber seals must undergo regular preventative replacement to avoid cycle failure.",
            },
            {
                code: "SOP-114",
                title: "Surgical Sterilization Parameters",
                status: "pass",
                log: "Immediate containment to quarantine the batch is compliant with SOP-114 sterilization deviation procedures.",
                quote: "Section 1.8: Any batch experiencing cycle deviations under 121C must be immediately quarantined.",
            },
        ],
        emailSubject:
            "GMP Quality Excursion & CAPA Report: Autoclave Cycle Excursion (Batch BCH-9942)",
        emailBody:
            "Dear John Doe,\n\nI am writing to report a Quality Excursion regarding batch BCH-9942 in the Memphis-DC facility. During the sterilization cycle, the autoclave chamber temperature fell to 118°C for 7 minutes due to a pressure valve leak. The operator immediately quarantined the autoclave load and requested maintenance support.\n\nOur 5-Whys RCA determined that the valve seal failed prematurely because the autoclave maintenance SOP-402 was based on annual calendar checks rather than actual cycle usage. To resolve this, we have replaced the valve seal and drafted a CAPA plan. Transitioning autoclave maintenance from a calendar-basis to a usage-basis is estimated to prevent similar occurrences and save up to $80k/year in wasted batches.\n\nPlease review the attached report and approve the CAPA plan.\n\nBest regards,\nQuality Engineering Team",
    },
    "scenario-2": {
        batch: "NVR-382",
        facility: "Basel-Line 2",
        severity: "Critical",
        manager: "John Doe",
        rawText:
            "Environmental monitoring detected active CFU count of 12 in Grade B filling line 2 (SOP limit is 5 CFU). Halted operations on batch NVR-382.",
        title: "Grade B Cleanroom Microbial Contamination",
        recordId: "NC-2026-0382",
        eventSummary:
            "Routine environmental monitoring during filling operations for batch NVR-382 detected an active Colony Forming Unit (CFU) count of 12 in Grade B filling line 2. This exceeds the standard operating limit of 5 CFU. Operations were halted immediately.",
        containment:
            "Halted filling operations, quarantined the partially filled batch NVR-382, and initiated an emergency cleanroom sanitization protocol.",
        date: "June 25, 2026",
        whys: [
            {
                num: "Why 1",
                text: "Microbial contamination of 12 CFU was detected in Grade B filling line 2.",
                isRoot: false,
            },
            {
                num: "Why 2",
                text: "Airborne particulates carrying microbes entered the sterile filling field.",
                isRoot: false,
            },
            {
                num: "Why 3",
                text: "Operator aseptic movement was non-compliant during manual interventions.",
                isRoot: false,
            },
            {
                num: "Why 4",
                text: "The operator bypassed glove sanitization before executing manual intervention.",
                isRoot: false,
            },
            {
                num: "Why 5",
                text: "The cleanroom layout design did not co-locate sanitizing dispensers next to the intervention ports, and refresher training on cleanroom aseptic behaviors (SOP-805) was overdue.",
                isRoot: true,
            },
        ],
        ca: [
            {
                id: "CA-1",
                title: "Grade B Area Sanitization & Clearance",
                desc: "Conduct a deep sanitization and microbial clearance testing of the Grade B filling line 2 sterile workspace to ensure CFU levels return to compliance.",
                owner: "Sanitation Team",
            },
            {
                id: "CA-2",
                title: "Reject Contaminated Batch Units",
                desc: "Reject and discard all units of batch NVR-382 that were exposed in the sterile field during the contamination window.",
                owner: "QA Lead",
            },
        ],
        pa: [
            {
                id: "PA-1",
                title: "Install Intervention Port Sanitizers",
                desc: "Install touchless, automated hand sanitizing dispensers directly adjacent to all manual intervention ports on filling line 2.",
                owner: "Facilities Manager",
            },
            {
                id: "PA-2",
                title: "Aseptic Intervention Refresher Training",
                desc: "Re-train all filling operators on cleanroom aseptic behaviors (SOP-805) with an emphasis on sanitizing immediately prior to manual interventions.",
                owner: "Quality Trainer",
            },
        ],
        auditScore: "96%",
        sops: [
            {
                code: "SOP-805",
                title: "Cleanroom Aseptic Behaviors & Interventions",
                status: "pass",
                log: "Containment and corrective actions comply with SOP-805. Preventive action directly addresses dispenser layout gaps.",
                quote: "Section 3.1: Operators must sanitize gloves immediately prior to and after performing any manual interventions.",
            },
        ],
        emailSubject:
            "GMP Quality Alert & CAPA: Grade B Cleanroom Microbial Contamination (Batch NVR-382)",
        emailBody:
            "Dear John Doe,\n\nI am writing to report a microbial contamination excursion on Grade B filling line 2 in the Basel-Line 2 facility, affecting batch NVR-382. Environmental monitoring detected an active CFU count of 12 (SOP limit is 5 CFU). Operations were halted, the batch quarantined, and sanitization initiated.\n\nOur 5-Whys RCA identified that the contamination was caused by operator aseptic movement violations during manual interventions due to a lack of close-by sanitizing dispensers. We are installing touchless sanitizers directly next to all intervention ports and re-training the team. Accelerating cleanroom release through these preventative changes is estimated to save $120k per run in downtime.\n\nBest regards,\nQuality Engineering Team",
    },
    "scenario-3": {
        batch: "NVR-8821",
        facility: "Basel-Packaging",
        severity: "Minor",
        manager: "John Doe",
        rawText:
            "Packaging line check found 12% of vials had misaligned labels for batch NVR-8821. Switched labeler sensor to manual.",
        title: "Packaging Line Label Misalignment Excursion",
        recordId: "NC-2026-8821",
        eventSummary:
            "During a routine packaging line inspection for batch NVR-8821, the inspector identified that 12% of finished vials had misaligned labels. The operator switched the labeler sensor to manual and paused automated sorting.",
        containment:
            "Paused automated sorting, quarantined the affected packaged lot of batch NVR-8821, and adjusted the labeler sensor to manual mode.",
        date: "June 25, 2026",
        whys: [
            {
                num: "Why 1",
                text: "12% of vials in batch NVR-8821 had misaligned labels during packaging.",
                isRoot: false,
            },
            {
                num: "Why 2",
                text: "The automated labeler applicator did not align properly with the vial collar.",
                isRoot: false,
            },
            {
                num: "Why 3",
                text: "The labeler optical tracking sensor was sending erroneous location coordinates.",
                isRoot: false,
            },
            {
                num: "Why 4",
                text: "The sensor lens was dirty, accumulating packaging dust and adhesive residue.",
                isRoot: false,
            },
            {
                num: "Why 5",
                text: "The packaging line clearance checklist (SOP-912) lacked explicit instructions for cleaning sensor optics, leading to dust buildup over extended production cycles.",
                isRoot: true,
            },
        ],
        ca: [
            {
                id: "CA-1",
                title: "Sort and Rework Packaged Lot",
                desc: "Sort the quarantined lot of batch NVR-8821 to remove misaligned labels, inspect vial integrity, and re-apply compliant labels.",
                owner: "Packaging Team",
            },
            {
                id: "CA-2",
                title: "Clean and Recalibrate Optical Sensors",
                desc: "Perform thorough cleaning of the labeler optical tracking sensor lenses and recalibrate sensor alignment to factory specifications.",
                owner: "Maintenance Tech",
            },
        ],
        pa: [
            {
                id: "PA-1",
                title: "Update Packaging Clearance SOP",
                desc: "Revise SOP-912 (Packaging Line Clearance Checklist) to add daily clean-and-check steps for all optical sensors.",
                owner: "Packaging Lead",
            },
            {
                id: "PA-2",
                title: "Install Air Jet Protective System",
                desc: "Install protective positive-pressure air-jets on the optical sensors to continuously blow away paper dust and adhesive residue during production runs.",
                owner: "Calibration Lead",
            },
        ],
        auditScore: "97%",
        sops: [
            {
                code: "SOP-912",
                title: "Packaging Inspection & Line Clearance",
                status: "pass",
                log: "The containment and planned corrections align with packaging clearance SOPs. The addition of sensor lens cleaning to the checklist directly mitigates recurrence risk.",
                quote: "Section 7.4: High-precision sensors must be verified clean and unobstructed prior to line clearance approval.",
            },
        ],
        emailSubject:
            "Quality Excursion Report: Vial Label Misalignment (Batch NVR-8821)",
        emailBody:
            "Dear John Doe,\n\nI am writing to notify you of a packaging label misalignment issue affecting batch NVR-8821 in the Basel-Packaging facility. Routine checks revealed that 12% of the vials had misaligned labels. The operator paused the line and set the labeler sensor to manual.\n\nOur 5-Whys RCA showed that the optical sensor lens was compromised by packaging dust and adhesive residue because daily clearance protocols lacked cleaning instructions. We have cleaned the sensor and revised the packaging line clearance checklist SOP-912. Installing air-jets and updating sensor maintenance is expected to save $45k/year in packaging line downtime and scrap.\n\nBest regards,\nQuality Engineering Team",
    },
};
