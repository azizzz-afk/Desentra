import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Textarea } from "../components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Label } from "../components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "../components/ui/dialog";
import { LogOut, Plus, Edit, Trash2, Sparkles } from "lucide-react";
import { toast } from "sonner";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const AdminDashboard = () => {
  const [faqs, setFaqs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingFaq, setEditingFaq] = useState(null);
  const [formData, setFormData] = useState({
    question: "",
    answer: "",
    category: ""
  });
  const navigate = useNavigate();

  useEffect(() => {
    // Check if logged in
    const token = localStorage.getItem("admin_token");
    if (!token) {
      navigate("/admin");
      return;
    }

    fetchFAQs();
  }, [navigate]);

  const fetchFAQs = async () => {
    try {
      const token = localStorage.getItem("admin_token");
      const response = await axios.get(`${API}/admin/faqs`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      setFaqs(response.data);
    } catch (error) {
      console.error("Error fetching FAQs:", error);
      if (error.response?.status === 401) {
        toast.error("Session expired. Please login again.");
        localStorage.removeItem("admin_token");
        navigate("/admin");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("admin_token");
    toast.success("Logged out successfully");
    navigate("/admin");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.question || !formData.answer || !formData.category) {
      toast.error("Please fill in all fields");
      return;
    }

    try {
      const token = localStorage.getItem("admin_token");
      
      if (editingFaq) {
        // Update FAQ
        await axios.put(
          `${API}/admin/faqs/${editingFaq.id}`,
          formData,
          {
            headers: { Authorization: `Bearer ${token}` }
          }
        );
        toast.success("FAQ updated successfully!");
      } else {
        // Create FAQ
        await axios.post(
          `${API}/admin/faqs`,
          formData,
          {
            headers: { Authorization: `Bearer ${token}` }
          }
        );
        toast.success("FAQ created successfully!");
      }

      setDialogOpen(false);
      setFormData({ question: "", answer: "", category: "" });
      setEditingFaq(null);
      fetchFAQs();
    } catch (error) {
      console.error("Error saving FAQ:", error);
      toast.error("Failed to save FAQ");
    }
  };

  const handleEdit = (faq) => {
    setEditingFaq(faq);
    setFormData({
      question: faq.question,
      answer: faq.answer,
      category: faq.category
    });
    setDialogOpen(true);
  };

  const handleDelete = async (faqId) => {
    if (!window.confirm("Are you sure you want to delete this FAQ?")) {
      return;
    }

    try {
      const token = localStorage.getItem("admin_token");
      await axios.delete(`${API}/admin/faqs/${faqId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success("FAQ deleted successfully!");
      fetchFAQs();
    } catch (error) {
      console.error("Error deleting FAQ:", error);
      toast.error("Failed to delete FAQ");
    }
  };

  const handleDialogClose = () => {
    setDialogOpen(false);
    setEditingFaq(null);
    setFormData({ question: "", answer: "", category: "" });
  };

  return (
    <div className="min-h-screen" style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}>
      {/* Header */}
      <header className="backdrop-blur-md bg-white/10 border-b border-white/20 sticky top-0 z-50">
        <div className="container mx-auto px-6 py-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
                <Sparkles className="w-7 h-7 text-white" />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-white" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>DESENTRA</h1>
                <p className="text-white/80 text-sm">Admin Dashboard</p>
              </div>
            </div>
            <div className="flex gap-3">
              <Button
                variant="outline"
                onClick={() => navigate("/")}
                className="bg-white/20 backdrop-blur-sm border-white/30 text-white hover:bg-white/30"
                data-testid="view-site-button"
              >
                View Site
              </Button>
              <Button
                variant="outline"
                onClick={handleLogout}
                className="bg-white/20 backdrop-blur-sm border-white/30 text-white hover:bg-white/30"
                data-testid="logout-button"
              >
                <LogOut className="w-4 h-4 mr-2" />
                Logout
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="container mx-auto px-6 py-12 max-w-6xl">
        <div className="flex justify-between items-center mb-8">
          <h2 className="text-3xl font-bold text-white" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>Manage FAQs</h2>
          
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button
                className="bg-white text-purple-600 hover:bg-white/90 shadow-lg"
                data-testid="add-faq-button"
                onClick={() => {
                  setEditingFaq(null);
                  setFormData({ question: "", answer: "", category: "" });
                }}
              >
                <Plus className="w-4 h-4 mr-2" />
                Add New FAQ
              </Button>
            </DialogTrigger>
            
            <DialogContent className="max-w-2xl" data-testid="faq-dialog">
              <DialogHeader>
                <DialogTitle className="text-2xl" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
                  {editingFaq ? "Edit FAQ" : "Create New FAQ"}
                </DialogTitle>
              </DialogHeader>
              
              <form onSubmit={handleSubmit} className="space-y-6 mt-4">
                <div className="space-y-2">
                  <Label htmlFor="category">Category</Label>
                  <Input
                    id="category"
                    placeholder="e.g., Vision & Mission, Membership, Policies"
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    data-testid="category-input"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="question">Question</Label>
                  <Input
                    id="question"
                    placeholder="Enter the FAQ question"
                    value={formData.question}
                    onChange={(e) => setFormData({ ...formData, question: e.target.value })}
                    data-testid="question-input"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="answer">Answer</Label>
                  <Textarea
                    id="answer"
                    placeholder="Enter the detailed answer"
                    value={formData.answer}
                    onChange={(e) => setFormData({ ...formData, answer: e.target.value })}
                    rows={6}
                    data-testid="answer-input"
                  />
                </div>

                <div className="flex gap-3 justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleDialogClose}
                    data-testid="cancel-button"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    className="bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700"
                    data-testid="save-faq-button"
                  >
                    {editingFaq ? "Update FAQ" : "Create FAQ"}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {loading ? (
          <div className="flex justify-center items-center h-64">
            <div className="text-white text-xl">Loading...</div>
          </div>
        ) : faqs.length === 0 ? (
          <Card className="backdrop-blur-xl bg-white/95 border-0 shadow-xl" data-testid="no-faqs-message">
            <CardContent className="p-12 text-center">
              <p className="text-gray-500 text-lg">No FAQs yet. Click "Add New FAQ" to create your first one.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-6" data-testid="faqs-list">
            {faqs.map((faq) => (
              <Card
                key={faq.id}
                className="backdrop-blur-xl bg-white/95 border-0 shadow-xl hover:shadow-2xl transition-shadow"
                data-testid={`faq-card-${faq.id}`}
              >
                <CardHeader className="pb-3">
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <span className="text-xs font-semibold text-purple-600 bg-purple-100 px-3 py-1 rounded-full">
                        {faq.category}
                      </span>
                      <CardTitle className="text-xl mt-3" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
                        {faq.question}
                      </CardTitle>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleEdit(faq)}
                        className="hover:bg-purple-100"
                        data-testid={`edit-faq-${faq.id}`}
                      >
                        <Edit className="w-4 h-4 text-purple-600" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(faq.id)}
                        className="hover:bg-red-100"
                        data-testid={`delete-faq-${faq.id}`}
                      >
                        <Trash2 className="w-4 h-4 text-red-600" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-gray-700 leading-relaxed">{faq.answer}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminDashboard;
