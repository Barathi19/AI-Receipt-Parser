# 🧾 AI Receipt Parser (MERN + Groq)

A lightweight, intelligent full-stack application designed to turn messy paper receipts into clean, structured data.

---

### • What did you build?

I built a functional end-to-end receipt management system that solves the "shoebox of receipts" problem. Users upload an image of a receipt, and the backend orchestrates a vision-based extraction process using the Llama 4 Scout model on Groq. The app doesn't just display text; it intelligently identifies the merchant, parses dates into standard formats, and breaks down individual line items with their respective prices. I also included a "human-in-the-loop" verification feature, allowing users to live-edit any AI-generated data before confirming it, ensuring the final record is 100% accurate.

### • What are the biggest tradeoffs you made, and why?

**1. Disk-Based Storage over Memory Buffers**
I’d defend my choice to use Multer’s `diskStorage`. While memory buffers are faster for quick processing, they are volatile and risky. If a server restarts or hits a memory limit during a high-res photo upload, the data is lost. By writing to disk, I ensured that we have a persistent audit trail of the original image, making it easier to debug extraction failures and allowing the frontend to serve the image directly via static middleware.

**2. Pivoting from Gemini to Groq**
I initially started with Gemini, but hit "Free Tier" quota bottlenecks that were stalling development. I made the executive decision to pivot to Groq. The tradeoff here was ecosystem consistency vs. performance. Groq’s LPU architecture reduced the "wait time" for the user from several seconds to under one second. In a real-world tool, that speed difference is the difference between a user feeling like the app is "broken" and feeling like it's "magic."

### • Where did you use an LLM, and for what?
I used **Groq (Llama 4 Scout)** as the heavy lifter for the OCR and structured data extraction. It’s responsible for "seeing" the receipt and returning a clean JSON object. I specifically used the `json_object` response format to avoid the headache of regex-cleaning markdown blocks. I also used **Gemini** as a "pair programmer" during the setup of the initial Express routing and to brainstorm the most efficient way to handle immutable state updates for the nested line-items array in React.

### • What would you do with another week?
If I had more time, my first priority would be **Image Pre-processing**. I'd implement a library like `sharp` to grayscale and auto-crop images on the backend before sending them to the LLM; this would significantly increase accuracy for low-light or wrinkled receipts. Secondly, I'd add **Spend Analytics**. Once you have the data, it’s a wasted opportunity not to show the user a chart of where their money is going (e.g., "You spent 40% more on groceries this week").

### • What's one thing in this spec you'd push back on?
I would push back on the requirement to **trust the AI-extracted "Total" field** blindly. If we are already extracting individual line items, the "Total" should be a **computed property** calculated by the code, not just read by the AI. LLMs are notoriously bad at basic arithmetic compared to a simple JavaScript `.reduce()` function. I’d propose that we extract the total for verification, but if the AI's "read" total doesn't match the sum of the line items, we should trigger a visual warning for the user. It’s better to be mathematically correct than to trust a probabilistic model for financial data.