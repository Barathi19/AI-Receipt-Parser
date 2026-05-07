interface LineItem {
  name: string;
  price: number;
}

interface ReceiptData {
  id: string;
  merchant: string | null;
  date: string | null;
  total: number | null;
  lineItems: LineItem[];
  imageUrl: string;
  status: "pending" | "confirmed";
  createdAt: string;
}