# Event Ticket Booking System

## Overview

## Features

### Document import (Gemini)
- **How it works:** Admins can upload a PDF, PNG, or JPEG event schedule (`POST /api/events/import/preview`) to extract candidate events via `@google/genai` structured output, review and edit rows inline (with deterministic code generation and dry-run validation), and confirm valid rows independently (`POST /api/events/import/confirm`).
- **Environment variables:** `GEMINI_API_KEY` (optional), `GEMINI_MODEL` (default `gemini-3.5-flash-lite`), `GEMINI_TIMEOUT_MS` (default `60000`), `IMPORT_DEFAULT_TIMEZONE` (default `Asia/Kolkata`).
- **Optionality & tests:** If `GEMINI_API_KEY` is omitted, the app boots normally and the preview endpoint returns `503 EXTRACTION_NOT_CONFIGURED`. Unit and integration tests use a fake/stubbed extractor and never make real network calls to Gemini.

## Tech Stack

## Setup

## Running Tests

## Test Report

## Screenshots

## My AI Usage
