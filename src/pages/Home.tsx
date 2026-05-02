import { useState, useEffect } from "react";
import { useAuth } from "../contexts/AuthContext";
import { db, OperationType, handleFirestoreError } from "../lib/firebase";
import { 
  collection, 
  query, 
  orderBy, 
  onSnapshot, 
  doc, 
  setDoc, 
  deleteDoc, 
  serverTimestamp 
} from "firebase/firestore";
import { Trash2, PenLine, ChevronRight, Calendar as CalendarIcon, Loader2, Sparkles } from "lucide-react";
import { format } from "date-fns";
import { cn } from "../lib/utils";

interface JournalEntry {
  id: string;
  userId: string;
  content: string;
  mood?: string;
  createdAt: any;
  updatedAt: any;
}

const MOODS = [
  { id: 'great', emoji: '🌟', label: 'Great' },
  { id: 'good', emoji: '😊', label: 'Good' },
  { id: 'okay', emoji: '😐', label: 'Okay' },
  { id: 'bad', emoji: '🌧️', label: 'Bad' },
  { id: 'awful', emoji: '💔', label: 'Awful' },
];

export default function Home() {
  const { user } = useAuth();
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [newContent, setNewContent] = useState("");
  const [selectedMood, setSelectedMood] = useState<string>("good");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!user) return;

    const entriesRef = collection(db, `users/${user.uid}/entries`);
    const q = query(entriesRef, orderBy("createdAt", "desc"));
    
    const unsubscribe = onSnapshot(
      q, 
      (snapshot) => {
        const fetchedEntries = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        })) as JournalEntry[];
        
        setEntries(fetchedEntries);
        setLoading(false);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, `users/${user.uid}/entries`);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newContent.trim()) return;
    
    setIsSubmitting(true);
    try {
      const entryId = crypto.randomUUID();
      const entryRef = doc(db, `users/${user.uid}/entries`, entryId);
      
      const newEntry = {
        userId: user.uid,
        content: newContent.trim(),
        mood: selectedMood,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };
      
      await setDoc(entryRef, newEntry);
      setNewContent("");
      // keep selected mood
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `users/${user.uid}/entries/NEW`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (entryId: string) => {
    if (!user || !window.confirm("Are you sure you want to delete this entry?")) return;
    
    try {
      const entryRef = doc(db, `users/${user.uid}/entries`, entryId);
      await deleteDoc(entryRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${user.uid}/entries/${entryId}`);
    }
  };

  const currentGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 18) return "Good afternoon";
    return "Good evening";
  };

  return (
    <div className="space-y-8 pb-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold text-foreground">
            {currentGreeting()}
          </h2>
          <p className="text-muted-foreground mt-1 text-lg">
            What's on your mind today?
          </p>
        </div>
        <div className="text-right text-muted-foreground font-medium flex items-center gap-2 md:justify-end">
          <CalendarIcon className="w-5 h-5" />
          {format(new Date(), "MMMM d, yyyy")}
        </div>
      </div>

      <div className="bg-background border border-border rounded-xl shadow-sm overflow-hidden">
        <form onSubmit={handleSubmit}>
          <div className="p-4 border-b border-border bg-muted/30">
            <div className="flex gap-2 overflow-x-auto pb-2 sm:pb-0 hide-scrollbar">
              {MOODS.map(mood => (
                <button
                  key={mood.id}
                  type="button"
                  onClick={() => setSelectedMood(mood.id)}
                  className={cn(
                    "flex-shrink-0 flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium transition-all",
                    selectedMood === mood.id 
                      ? "bg-primary-100 text-primary-700 dark:bg-primary-900/30 dark:text-primary-400 ring-1 ring-primary-500/50" 
                      : "bg-background text-muted-foreground hover:bg-muted"
                  )}
                >
                  <span>{mood.emoji}</span>
                  <span>{mood.label}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="p-4">
            <textarea
              value={newContent}
              onChange={(e) => setNewContent(e.target.value)}
              placeholder="Write your thoughts here..."
              className="w-full min-h-[120px] resize-none bg-transparent border-none focus:ring-0 p-0 text-foreground text-lg placeholder:text-muted-foreground/50"
              required
            />
          </div>
          <div className="px-4 py-3 bg-muted/10 flex justify-end border-t border-border">
            <button
              type="submit"
              disabled={isSubmitting || !newContent.trim()}
              className="px-6 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-lg font-medium transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <PenLine className="w-4 h-4" />
              )}
              Save Entry
            </button>
          </div>
        </form>
      </div>

      <div className="space-y-6">
        <h3 className="text-xl font-semibold flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-primary-500" />
          Recent Entries
        </h3>
        
        {loading ? (
          <div className="flex justify-center py-12">
             <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
          </div>
        ) : entries.length === 0 ? (
          <div className="text-center py-12 bg-muted/30 rounded-xl border border-border border-dashed">
             <p className="text-muted-foreground">It's quiet here. Write your first entry above!</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {entries.map(entry => {
              const mood = MOODS.find(m => m.id === entry.mood);
              const date = entry.createdAt?.toDate() || new Date();
              
              return (
                <div key={entry.id} className="group relative bg-background border border-border focus-within:ring-2 focus-within:ring-primary-500 rounded-xl p-5 hover:border-border/80 transition-all hover:shadow-sm">
                  <div className="flex justify-between items-start mb-3">
                    <div className="flex items-center gap-3">
                      {mood && (
                        <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center text-lg" title={mood.label}>
                          {mood.emoji}
                        </div>
                      )}
                      <div>
                        <div className="font-medium text-foreground">
                          {format(date, "EEEE, MMMM d")}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {format(date, "h:mm a")}
                        </div>
                      </div>
                    </div>
                    
                    <button
                      onClick={() => handleDelete(entry.id)}
                      className="p-2 text-muted-foreground hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors opacity-0 group-hover:opacity-100 focus:opacity-100"
                      aria-label="Delete entry"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  
                  <div className="text-foreground whitespace-pre-wrap leading-relaxed">
                    {entry.content}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
