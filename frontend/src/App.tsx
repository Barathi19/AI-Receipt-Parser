import { useState, useEffect, useRef } from "react";
import axios from "axios";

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

const App = () => {
  const [file, setFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [receipts, setReceipts] = useState<ReceiptData[]>([]);
  const [loading, setLoading] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editData, setEditData] = useState<Partial<ReceiptData>>({});

  const fetchReceipts = async () => {
    const res = await axios.get("http://localhost:5000/api/receipts");
    setReceipts(res.data);
  };

  const handleUpload = async () => {
    if (!file) return;
    setLoading(true);
    const formData = new FormData();
    formData.append("receipt", file);

    try {
      await axios.post("http://localhost:5000/api/upload", formData);
      setFile(null);
      fetchReceipts();
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (error) {
      console.error(error, "ERROR");
      alert("Error uploading receipt");
    } finally {
      setLoading(false);
    }
  };

  const updateReceipt = async (id: string) => {
    try {
      await axios.put(`http://localhost:5000/api/receipt/${id}`, {
        ...editData,
        status: "confirmed",
      });
      setEditingId(null);
      fetchReceipts();
    } catch (error) {
      console.error(error);
      alert("Failed to update receipt");
    }
  };

  const handleLineItemChange = (
    index: number,
    field: keyof LineItem,
    value: string | number,
  ) => {
    if (!editData.lineItems) return;

    // 1. Create a shallow copy of the line items array
    const updatedItems = [...editData.lineItems];

    // 2. Update the specific field
    updatedItems[index] = {
      ...updatedItems[index],
      [field]: field === "price" ? Number(value) : value,
    };

    // 3. Update the main edit state
    setEditData({ ...editData, lineItems: updatedItems });
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchReceipts();
  }, []);

  return (
    <div className="min-h-screen bg-gray-50 p-8 font-sans">
      <div className="max-w-4xl mx-auto">
        <header className="mb-10 text-center">
          <h1 className="text-4xl font-bold text-gray-900">
            AI Receipt Parser
          </h1>
          <p className="text-gray-500 mt-2">
            Upload a receipt and let Gemini do the work.
          </p>
        </header>

        {/* Upload Section */}
        <div className="bg-white p-6 rounded-xl shadow-sm mb-8 border border-gray-200">
          <div className="flex items-center gap-4">
            <input
              type="file"
              ref={fileInputRef}
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
            />
            <button
              onClick={handleUpload}
              disabled={loading || !file}
              className={`px-6 py-2 rounded-lg font-medium text-white ${loading ? "bg-gray-400" : "bg-blue-600 hover:bg-blue-700"} transition`}
            >
              {loading ? "Processing..." : "Upload & Parse"}
            </button>
          </div>
        </div>

        {/* Results List */}
        <div className="space-y-6">
          <h2 className="text-xl font-semibold text-gray-800">
            Recent Receipts
          </h2>
          {receipts.length === 0 && (
            <p className="text-gray-400">No receipts parsed yet.</p>
          )}

          {receipts.map((r) => (
            <div
              key={r.id}
              className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex flex-col md:flex-row gap-6"
            >
              <img
                src={r.imageUrl}
                alt="Receipt"
                className="w-32 h-40 object-cover rounded-lg border"
              />

              <div className="flex-1">
                <div className="flex justify-between items-start">
                  <div>
                    {editingId === r.id ? (
                      <input
                        className="border p-1 rounded font-bold text-gray-900"
                        value={editData.merchant || ""}
                        onChange={(e) =>
                          setEditData({ ...editData, merchant: e.target.value })
                        }
                      />
                    ) : (
                      <h3 className="text-lg font-bold text-gray-900">
                        {r.merchant || "Unknown"}
                      </h3>
                    )}
                    {editingId === r.id ? (
                      <input
                        className="border p-1 rounded font-bold text-gray-900"
                        value={editData.date || ""}
                        onChange={(e) =>
                          setEditData({ ...editData, date: e.target.value })
                        }
                      />
                    ) : (
                      <p className="text-sm text-gray-500">
                        {r.date || "No Date"}
                      </p>
                    )}
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${r.status === "confirmed" ? "bg-green-100 text-green-700" : "bg-yellow-100 text-yellow-700"}`}
                  >
                    {r.status}
                  </span>
                </div>

                <div className="mt-4">
                  <p className="text-sm font-semibold text-gray-700">Items:</p>
                  <ul className="text-sm text-gray-600">
                    {r.lineItems?.map((item: LineItem, i: number) => (
                      <li
                        key={i}
                        className="flex gap-2 justify-between border-b border-gray-50 py-1 items-center"
                      >
                        {editingId === r.id ? (
                          <>
                            <input
                              className="flex-1 border rounded px-1 text-gray-700"
                              value={editData.lineItems?.[i]?.name || ""}
                              onChange={(e) =>
                                handleLineItemChange(i, "name", e.target.value)
                              }
                            />
                            <input
                              type="number"
                              className="w-20 border rounded px-1 text-right"
                              value={editData.lineItems?.[i]?.price || 0}
                              onChange={(e) =>
                                handleLineItemChange(i, "price", e.target.value)
                              }
                            />
                          </>
                        ) : (
                          <>
                            <span>{item.name}</span>
                            <span>Rs. {item.price?.toFixed(2)}</span>
                          </>
                        )}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-2 flex justify-between font-bold text-gray-900 border-t pt-1">
                    <span>Total</span>
                    {editingId === r.id ? (
                      <input
                        className="border p-1 rounded font-bold text-gray-900"
                        value={editData.total || ""}
                        onChange={(e) =>
                          setEditData({ ...editData, total: Number(e.target.value) })
                        }
                      />
                    ) : (
                      <span>
                        Rs.
                        {r.total?.toLocaleString("en-IN", {
                          style: "currency",
                          currency: "INR",
                        })}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex gap-2">
                  {editingId === r.id ? (
                    <>
                      <button
                        onClick={() => updateReceipt(r.id)}
                        className="text-sm bg-green-600 text-white px-3 py-1 rounded"
                      >
                        Save
                      </button>
                      <button
                        onClick={() => setEditingId(null)}
                        className="text-sm bg-gray-300 px-3 py-1 rounded"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => {
                        setEditingId(r.id);
                        setEditData(r);
                      }}
                      className="text-sm text-blue-600 hover:underline"
                    >
                      Edit Data
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default App;
