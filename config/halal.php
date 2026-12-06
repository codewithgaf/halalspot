<?php

return [
    // Founder-approved DEP-02 / DEP-03 decisions, 2026-12-05.
    'intake_policy_version' => env('HALAL_INTAKE_POLICY_VERSION', 'HS-PRIVACY-001-v1'),
    'review_policy_version' => env('HALAL_REVIEW_POLICY_VERSION', 'HS-HALAL-SOP-001-v1'),
    'document_review_policy_version' => env('HALAL_DOCUMENT_REVIEW_POLICY_VERSION', 'HAL-CR-002-v1'),
    'report_policy_version' => env('HALAL_REPORT_POLICY_VERSION', 'HS-REPORTS-001-v1'),
    // Enable only after the required qualified advisory review for production.
    'declarations_enabled' => env('HALAL_DECLARATIONS_ENABLED', false),
];
