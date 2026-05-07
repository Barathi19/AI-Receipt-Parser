import express, { Request, Response } from "express";
import multer from "multer";
import cors from "cors";
import dotenv from "dotenv";
import fs from "fs/promises";
import path from "path";
import { Groq } from "groq-sdk";

dotenv.config();

const app = express();
const DATA_FILE = path.resolve("receipts.json");

// Middleware
app.use(cors());
app.use(express.json());
app.use("/uploads", express.static("uploads"));
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "uploads/");
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    cb(null, file.fieldname + "-" + uniqueSuffix + ext);
  },
});

const upload = multer({ storage: storage });

// Initialize Groq
const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

/**
 * Helper: Read receipts from local JSON file
 */
async function getReceipts(): Promise<ReceiptData[]> {
  try {
    const data = await fs.readFile(DATA_FILE, "utf-8");
    return JSON.parse(data);
  } catch {
    return [];
  }
}

/**
 * Helper: Save receipts to local JSON file
 */
async function saveReceipts(receipts: ReceiptData[]): Promise<void> {
  await fs.writeFile(DATA_FILE, JSON.stringify(receipts, null, 2));
}

async function parseWithGroq(
  fileType: string,
  base64Image: string,
  attempt = 1,
): Promise<Partial<ReceiptData>> {
  const MAX_RETRIES = 3;

  try {
    const completion = await groq.chat.completions.create({
      model: "meta-llama/llama-4-scout-17b-16e-instruct",
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `Analyze this Indian receipt image. Extract ONLY a JSON object:
          {
            "merchant": "string",
            "date": "string (YYYY-MM-DD)",
            "total": number,
            "currency": "INR",
            "lineItems": [{"name": "string", "price": number}]
          }`,
            },
            {
              type: "image_url",
              image_url: {
                url: `data:${fileType};base64,${base64Image}`,
              },
            },
          ],
        },
      ],
      response_format: { type: "json_object" },
    });

    return JSON.parse(completion.choices[0].message.content || "{}");
  } catch (error: any) {
    // If it's a Rate Limit (429) and we haven't exhausted retries
    if (error.status === 429 && attempt <= MAX_RETRIES) {
      const waitTime = Math.pow(2, attempt) * 1000;
      console.warn(
        `Rate limit hit. Retrying in ${waitTime / 1000}s (Attempt ${attempt})...`,
      );

      await new Promise((resolve) => setTimeout(resolve, waitTime));
      return parseWithGroq(fileType, base64Image, attempt + 1);
    }

    // If it's a different error or out of retries, throw it
    throw error;
  }
}

// --- ROUTES ---
app.post(
  "/api/upload",
  upload.single("receipt"),
  async (req: Request, res: Response): Promise<void> => {
    if (!req.file) {
      res.status(400).json({ error: "No receipt image uploaded." });
      return;
    }

    try {
      // 1. Convert the uploaded file to Base64 (Groq requires this for Vision)
      const imageBuffer = await fs.readFile(req.file.path);
      const base64Image = imageBuffer.toString("base64");

      const extractedData = await parseWithGroq(req.file.mimetype, base64Image);

      // 4. Save to your local "database" (Same as your original code)
      const receipts = await getReceipts();
      const newEntry: ReceiptData = {
        id: Date.now().toString(),
        merchant: extractedData.merchant ?? "Unknown",
        date: extractedData.date ?? null,
        total: extractedData.total ?? 0,
        lineItems: extractedData.lineItems ?? [],
        imageUrl: `http://localhost:5000/uploads/${req.file.filename}`,
        status: "pending",
        createdAt: new Date().toISOString(),
      };

      receipts.push(newEntry);
      await saveReceipts(receipts);

      res.json(newEntry);
    } catch (error) {
      console.error("Groq Parsing Error:", error);
      res.status(500).json({ error: "Failed to parse receipt with Groq AI." });
    }
  },
);

app.get("/api/receipts", async (_: Request, res: Response) => {
  const receipts = await getReceipts();
  res.json(receipts);
});

app.put(
  "/api/receipt/:id",
  async (req: Request, res: Response): Promise<void> => {
    const receipts = await getReceipts();
    const index = receipts.findIndex((r) => r.id === req.params.id);

    if (index !== -1) {
      receipts[index] = { ...receipts[index], ...req.body };
      await saveReceipts(receipts);
      res.json(receipts[index]);
    } else {
      res.status(404).json({ error: "Receipt not found" });
    }
  },
);

const PORT = 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});
