use axum::{extract::State, Json};
use serde_json::{json, Value};
use std::sync::Arc;

use crate::AppState;

/// POST /api/v1/integrations/ocr/process - Process a document with OCR.
pub async fn process_document(
    State(_state): State<Arc<AppState>>,
) -> Json<Value> {
    // Stub: In production, integrate with Tesseract, AWS Textract, or Google Vision
    Json(json!({
        "status": "processed",
        "job_id": format!("ocr-{}", uuid::Uuid::new_v4()),
        "result": {
            "text": "Sample extracted text from document",
            "confidence": 0.95,
            "pages": 1
        },
        "message": "OCR processing stub — integrate Tesseract/Textract to activate"
    }))
}

/// GET /api/v1/integrations/ocr/status/{job_id} - Check OCR job status.
pub async fn job_status() -> Json<Value> {
    Json(json!({
        "status": "completed",
        "message": "OCR job status stub"
    }))
}
