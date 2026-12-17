<!-- Fictional test material for Chapter 11. Fenmoor Community Health,
     its systems and this interface note are invented. -->

# Interface note IN-014: laboratory results for community services

Version 0.3, 2 December 2026. Owner: clinical systems team. Status: draft for review.

## Purpose

This note describes how laboratory results reach community clinicians at Fenmoor Community Health. It covers blood sciences and microbiology results for patients under the care of community nursing and therapy teams. It does not cover point-of-care testing.

## Current flow

The Acute trust laboratory system sends test results to the Pathology results viewer as each result is authorised. Messages pass through the acute trust's integration engine, which the acute trust operates.

The Pathology results viewer files a report for each result in the Electronic patient record. Clinicians see new reports in their task list in the Electronic patient record.

Microbiology results are an exception. Since the laboratory upgrade in October 2026, the Acute trust laboratory system sends microbiology results directly to the Electronic patient record. The Pathology results viewer no longer receives them.

## Ownership

The Pathology results viewer is owned by the pathology IT team at the acute trust. The clinical systems team at Fenmoor supports its use by community staff.

## Known issues

Results for patients who are registered with a GP practice outside the area sometimes arrive without an NHS number. These results are held in a queue in the Pathology results viewer until a member of the clinical systems team matches them by hand.
