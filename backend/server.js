require('dotenv').config();
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const pdfParse = require('pdf-parse');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const { PERSONAS, SCORING_WEIGHTS } = require('./personas');
const { SAMPLES } = require('./samples');

const app = express();
const PORT = process.env.PORT || 3001;
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

app.use(cors());
app.use(express.json({ limit: '12mb' }));

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf'];
        if (allowed.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error(`Unsupported file type: ${file.mimetype}`));
        }
    }
});

// ─── Demo Samples ───────────────────────────────────────────────
app.get('/api/samples', (req, res) => {
    res.json(SAMPLES);
});

// ─── Extraction Prompt ──────────────────────────────────────────
function buildExtractionPrompt(textContent) {
    return `You are a campaign content analyst. Analyze the following campaign asset and extract structured information.

${textContent ? `Campaign text content:\n"""\n${textContent}\n"""` : 'Analyze the provided image for visual and textual content.'}

Return ONLY valid JSON with this exact structure:
{
  "headline": "The primary headline or title of the campaign",
  "claims": ["List of factual or value claims made"],
  "calls_to_action": ["List of CTAs"],
  "tone_summary": "2-3 sentence summary of the overall tone",
  "visual_theme_summary": "2-3 sentence summary of visual elements, imagery, and design choices (describe what you observe if an image is provided, or infer from text formatting cues)",
  "disclaimers": ["Any disclaimers, fine print, or qualifying statements found"]
}`;
}

// ─── Evaluation + Scoring + Rewrite Prompt ──────────────────────
function buildEvaluationPrompt(extraction) {
    const personaDescriptions = PERSONAS.map(p =>
        `- **${p.name}** (${p.id}): ${p.description} | Psychographic: ${p.psychographic} | Lens: ${p.evaluation_lens}`
    ).join('\n');

    const weightsDesc = Object.entries(SCORING_WEIGHTS)
        .map(([k, v]) => `${k}: ${(v * 100).toFixed(0)}%`)
        .join(', ');

    return `You are a campaign risk analyst. Given the extracted campaign content below, perform three tasks:

## Extracted Campaign Content
${JSON.stringify(extraction, null, 2)}

## Task 1: Audience Segment Evaluation
Evaluate how each of these audience segments would perceive this campaign:

${personaDescriptions}

For each persona, return structured analysis.

## Task 2: Risk Scoring
Compute risk scores (0-100, where 0 = no risk, 100 = maximum risk) for these dimensions:
- overclaim_risk: Are claims exaggerated, unsubstantiated, or misleading?
- tone_mismatch_risk: Does the tone feel inappropriate, try-hard, or inconsistent with the message?
- authenticity_risk: Does the campaign feel performative, insincere, or disconnected from reality?
- inclusivity_sensitivity: Could the campaign alienate, exclude, or offend specific groups?

Then compute an overall backlash_score as a weighted average using these weights: ${weightsDesc}.

## Task 3: High-Risk Phrases & Rewrite Suggestions
Identify specific phrases that carry risk and suggest improvements.

Return ONLY valid JSON with this exact structure:
{
  "audiences": [
    {
      "persona_id": "persona_id_string",
      "persona_name": "Display Name",
      "perceived_intent": "How this persona interprets the campaign's purpose",
      "trust_level": 7,
      "authenticity_perception": "How authentic this feels to them",
      "overclaim_detection": "Which claims they'd challenge and why",
      "tone_alignment": "How well the tone resonates or clashes",
      "backlash_triggers": ["Specific elements that could provoke negative reaction"]
    }
  ],
  "risk_scores": {
    "overclaim_risk": 65,
    "tone_mismatch_risk": 40,
    "authenticity_risk": 55,
    "inclusivity_sensitivity": 30,
    "backlash_score": 49
  },
  "high_risk_phrases": [
    {
      "phrase": "exact phrase from the campaign",
      "risk_type": "overclaim|tone|authenticity|inclusivity",
      "severity": 8,
      "explanation": "Why this phrase is risky"
    }
  ],
  "rewrite_suggestions": [
    {
      "original": "original risky phrase",
      "suggested": "improved version",
      "rationale": "Why this revision reduces risk",
      "expected_risk_reduction": 15
    }
  ]
}`;
}

// ─── Gemini Call Helper ─────────────────────────────────────────
async function callGemini(prompt, imageData = null) {
    const model = genAI.getGenerativeModel({ model: GEMINI_MODEL });

    const parts = [];
    if (imageData) {
        parts.push({
            inlineData: {
                mimeType: imageData.mimeType,
                data: imageData.base64
            }
        });
    }
    parts.push({ text: prompt });

    const result = await model.generateContent(parts);
    const response = await result.response;
    let text = response.text();

    // Strip markdown code fences if present
    text = text.replace(/^```(?:json)?\s*\n?/i, '').replace(/\n?```\s*$/i, '');
    return JSON.parse(text);
}

// ─── Extract content from upload ────────────────────────────────
async function extractContent(file) {
    if (!file) return null;

    if (file.mimetype === 'application/pdf') {
        const pdfData = await pdfParse(file.buffer);
        return { text: pdfData.text, imageData: null };
    }

    // Image files
    return {
        text: null,
        imageData: {
            mimeType: file.mimetype,
            base64: file.buffer.toString('base64')
        }
    };
}

// ─── NDJSON stream helper ───────────────────────────────────────
function sendStage(res, stage, data = null) {
    res.write(JSON.stringify({ stage, data }) + '\n');
}

// ─── Main Analyze Endpoint ──────────────────────────────────────
app.post('/api/analyze', upload.single('file'), async (req, res) => {
    try {
        // Set up NDJSON streaming
        res.setHeader('Content-Type', 'application/x-ndjson');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');

        const textInput = req.body?.text || '';
        const file = req.file;

        // Validate input
        if (!textInput && !file) {
            res.status(400).json({ error: 'No input provided', stage: 'validation', detail: 'Please provide text or upload a file (image or PDF).' });
            return;
        }

        // ── Stage 1: Extract ──
        sendStage(res, 'extracting');

        let extractionResult;
        try {
            let imageData = null;
            let textContent = textInput;

            if (file) {
                const content = await extractContent(file);
                if (content.text) textContent = content.text;
                if (content.imageData) imageData = content.imageData;
            }

            const extractionPrompt = buildExtractionPrompt(textContent);
            extractionResult = await callGemini(extractionPrompt, imageData);
        } catch (err) {
            sendStage(res, 'error', { error: 'Extraction failed', stage: 'extraction', detail: err.message });
            res.end();
            return;
        }

        sendStage(res, 'extracted', extractionResult);

        // ── Stage 2: Evaluate + Score + Rewrite ──
        sendStage(res, 'evaluating');

        let evaluationResult;
        try {
            const evalPrompt = buildEvaluationPrompt(extractionResult);
            evaluationResult = await callGemini(evalPrompt);
        } catch (err) {
            sendStage(res, 'error', { error: 'Evaluation failed', stage: 'evaluation', detail: err.message });
            res.end();
            return;
        }

        sendStage(res, 'complete', {
            extraction: extractionResult,
            ...evaluationResult
        });

        res.end();
    } catch (err) {
        // If headers not sent yet, send JSON error
        if (!res.headersSent) {
            res.status(500).json({ error: 'Internal server error', stage: 'unknown', detail: err.message });
        } else {
            sendStage(res, 'error', { error: 'Unexpected error', stage: 'unknown', detail: err.message });
            res.end();
        }
    }
});

// ─── Rewrite Re-analysis Endpoint ───────────────────────────────
app.post('/api/rewrite', async (req, res) => {
    try {
        const { text } = req.body;

        if (!text || !text.trim()) {
            res.status(400).json({ error: 'No text provided', stage: 'validation', detail: 'Please provide revised campaign text.' });
            return;
        }

        res.setHeader('Content-Type', 'application/x-ndjson');
        res.setHeader('Cache-Control', 'no-cache');

        sendStage(res, 'extracting');

        let extractionResult;
        try {
            const extractionPrompt = buildExtractionPrompt(text);
            extractionResult = await callGemini(extractionPrompt);
        } catch (err) {
            sendStage(res, 'error', { error: 'Extraction failed', stage: 'extraction', detail: err.message });
            res.end();
            return;
        }

        sendStage(res, 'extracted', extractionResult);
        sendStage(res, 'evaluating');

        let evaluationResult;
        try {
            const evalPrompt = buildEvaluationPrompt(extractionResult);
            evaluationResult = await callGemini(evalPrompt);
        } catch (err) {
            sendStage(res, 'error', { error: 'Evaluation failed', stage: 'evaluation', detail: err.message });
            res.end();
            return;
        }

        sendStage(res, 'complete', {
            extraction: extractionResult,
            ...evaluationResult
        });

        res.end();
    } catch (err) {
        if (!res.headersSent) {
            res.status(500).json({ error: 'Internal server error', stage: 'unknown', detail: err.message });
        } else {
            sendStage(res, 'error', { error: 'Unexpected error', stage: 'unknown', detail: err.message });
            res.end();
        }
    }
});

// ─── Error handler for multer ───────────────────────────────────
app.use((err, req, res, next) => {
    if (err instanceof multer.MulterError) {
        res.status(400).json({ error: err.message, stage: 'upload', detail: 'File upload error. Max size is 10MB.' });
    } else if (err) {
        res.status(400).json({ error: err.message, stage: 'upload', detail: 'Invalid file upload.' });
    } else {
        next();
    }
});

app.listen(PORT, () => {
    console.log(`🛡️  Backlash Predictor API running on http://localhost:${PORT}`);
    console.log(`   Model: ${GEMINI_MODEL}`);
});
