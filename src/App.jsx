
import { useEffect, useState } from "react";
import "./App.css";
import { supabase } from "./supabase";
import AuthGate from "./AuthGate";

const initialTasks = [
  { title: "انتشار استوری صبح بخیر", category: "استوری‌ها", owner: "حنانه", date: "", done: false },
  { title: "آماده‌سازی عکس و هشتگ صبح بخیر", category: "استوری‌ها", owner: "من", date: "", done: true },
  { title: "تعامل با پیج‌های مرتبط در اکسپلور", category: "تعامل", owner: "مشترک", date: "", done: false },
  { title: "لایک کردن کامنت‌های کاربران", category: "تعامل", owner: "مشترک", date: "", done: false },
  { title: "انتشار Trial Reel شبانه", category: "انتشار محتوا", owner: "مشترک", date: "", done: false },
  { title: "ساخت میم از قسمت جدید", category: "تولید محتوا", owner: "من", date: "", done: false },
];

const categories = [
  "استوری‌ها",
  "تعامل",
  "انتشار محتوا",
  "تولید محتوا",
  "برنامه‌ریزی",
  "وظایف دیگر",
];

function mapTask(row) {
  return {
    id: row.id,
    title: row.title,
    category: row.task_type || "وظایف دیگر",
    owner: row.assigned_to || "مشترک",
    date: row.due_date || "",
    done: Boolean(row.completed),
    archivedAt: row.archived_at
      ? new Date(row.archived_at).toLocaleDateString("fa-IR")
      : "",
  };
}

function Dashboard() {
  const [tasks, setTasks] = useState([]);
  const [archive, setArchive] = useState([]);
  const [workspaceId, setWorkspaceId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");

  const [newTask, setNewTask] = useState("");
  const [newOwner, setNewOwner] = useState("مشترک");
  const [newDate, setNewDate] = useState("");
  const [newCategory, setNewCategory] = useState("تولید محتوا");
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [activePage, setActivePage] = useState("dashboard");

  const completed = tasks.filter((task) => task.done).length;
  const progress = tasks.length ? (completed / tasks.length) * 100 : 0;

  async function fetchTasks(id) {
    const { data, error } = await supabase
      .from("tasks")
      .select("*")
      .eq("workspace_id", id)
      .order("created_at", { ascending: true });

    if (error) throw error;

    const mapped = (data || []).map(mapTask);

    setTasks(
      mapped.filter((task) => !data.find((row) => row.id === task.id)?.archived)
    );

    setArchive(
      mapped.filter((task) => data.find((row) => row.id === task.id)?.archived)
    );
  }

  useEffect(() => {
    let channel;
    let cancelled = false;

    async function initialize() {
      try {
        setLoading(true);
        setNotice("");

        const { data: id, error: workspaceError } =
          await supabase.rpc("get_or_create_workspace");

        if (workspaceError) throw workspaceError;
        if (!id) throw new Error("فضای کاری پیدا نشد.");

        if (cancelled) return;
        setWorkspaceId(id);

        const { data, error } = await supabase
          .from("tasks")
          .select("*")
          .eq("workspace_id", id)
          .order("created_at", { ascending: true });

        if (error) throw error;

        // وظایف نمونه فقط برای فضای کاری خالی ساخته می‌شوند.
        if (data.length === 0) {
          const seedTasks = initialTasks.map((task) => ({
            title: task.title,
            task_type: task.category,
            assigned_to: task.owner,
            due_date: task.date || null,
            completed: task.done,
            archived: false,
            workspace_id: id,
          }));

          const { error: seedError } = await supabase
            .from("tasks")
            .insert(seedTasks);

          if (seedError) throw seedError;
        }

        if (cancelled) return;

        await fetchTasks(id);

        channel = supabase
          .channel(`tasks-${id}`)
          .on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table: "tasks",
              filter: `workspace_id=eq.${id}`,
            },
            () => {
              fetchTasks(id).catch((error) =>
                setNotice("خطا در دریافت تغییرات: " + error.message)
              );
            }
          )
          .subscribe();
      } catch (error) {
        console.error(error);
        setNotice("خطا در بارگذاری اطلاعات: " + error.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    initialize();

    return () => {
      cancelled = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, []);

  async function refreshTasks() {
    if (workspaceId) {
      await fetchTasks(workspaceId);
    }
  }

  async function toggleTask(id) {
    const task = tasks.find((item) => item.id === id);
    if (!task) return;

    const { error } = await supabase
      .from("tasks")
      .update({ completed: !task.done })
      .eq("id", id)
      .eq("workspace_id", workspaceId);

    if (error) {
      setNotice("خطا در تغییر وضعیت: " + error.message);
      return;
    }

    await refreshTasks();
  }

  async function addTask(e) {
    e.preventDefault();
    if (!newTask.trim() || !workspaceId) return;

    const { error } = await supabase.from("tasks").insert({
      title: newTask.trim(),
      task_type: newCategory,
      assigned_to: newOwner,
      due_date: newDate || null,
      completed: false,
      archived: false,
      workspace_id: workspaceId,
    });

    if (error) {
      setNotice("خطا در افزودن وظیفه: " + error.message);
      return;
    }

    setNewTask("");
    setNewOwner("مشترک");
    setNewDate("");
    setNewCategory("تولید محتوا");
    setNotice("وظیفه با موفقیت ذخیره شد 🌷");
    await refreshTasks();
  }

  function startEditing(task) {
    setEditingId(task.id);
    setEditForm({ ...task });
  }

  async function saveEdit(e) {
    e.preventDefault();
    if (!editForm.title.trim()) return;

    const { error } = await supabase
      .from("tasks")
      .update({
        title: editForm.title.trim(),
        task_type: editForm.category,
        assigned_to: editForm.owner,
        due_date: editForm.date || null,
      })
      .eq("id", editingId)
      .eq("workspace_id", workspaceId);

    if (error) {
      setNotice("خطا در ویرایش: " + error.message);
      return;
    }

    setEditingId(null);
    setEditForm({});
    setNotice("تغییرات ذخیره شد 💗");
    await refreshTasks();
  }

  async function deleteTask(id) {
    if (!window.confirm("از حذف این وظیفه مطمئنی؟")) return;

    const { error } = await supabase
      .from("tasks")
      .delete()
      .eq("id", id)
      .eq("workspace_id", workspaceId);

    if (error) {
      setNotice("خطا در حذف: " + error.message);
      return;
    }

    await refreshTasks();
  }

  async function moveToArchive(id) {
    const { error } = await supabase
      .from("tasks")
      .update({
        archived: true,
        archived_at: new Date().toISOString(),
      })
      .eq("id", id)
      .eq("workspace_id", workspaceId);

    if (error) {
      setNotice("خطا در انتقال به آرشیو: " + error.message);
      return;
    }

    await refreshTasks();
  }

  async function restoreTask(id) {
    const { error } = await supabase
      .from("tasks")
      .update({
        archived: false,
        archived_at: null,
      })
      .eq("id", id)
      .eq("workspace_id", workspaceId);

    if (error) {
      setNotice("خطا در بازگرداندن وظیفه: " + error.message);
      return;
    }

    await refreshTasks();
  }

  async function deleteArchivedTask(id) {
    if (!window.confirm("این وظیفه برای همیشه حذف شود؟")) return;

    const { error } = await supabase
      .from("tasks")
      .delete()
      .eq("id", id)
      .eq("workspace_id", workspaceId);

    if (error) {
      setNotice("خطا در حذف: " + error.message);
      return;
    }

    await refreshTasks();
  }

  function changePage(page) {
    setActivePage(page);
    document.getElementById(page)?.scrollIntoView({
      behavior: "smooth",
    });
  }

  if (loading) {
    return (
      <div className="app" style={{ padding: 40 }}>
        در حال بارگذاری وظایف... 🌷
      </div>
    );
  }

  return (
    <main className="app">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-icon">♡</span>
          <div>
            <h2>RomSeries</h2>
            <small>OUR LITTLE WORKSPACE</small>
          </div>
        </div>

        <div className="menu-title">فضای کاری</div>

        <nav>
          <button
            className={`nav-item ${activePage === "dashboard" ? "active" : ""}`}
            onClick={() => changePage("dashboard")}
          >
            ▦ داشبورد
          </button>

          <button
            className={`nav-item ${activePage === "tasks" ? "active" : ""}`}
            onClick={() => changePage("tasks")}
          >
            ☑ وظایف روزانه
          </button>

          <button
            className={`nav-item ${activePage === "weekly" ? "active" : ""}`}
            onClick={() => changePage("weekly")}
          >
            ▤ برنامه هفتگی
          </button>

          <button
            className={`nav-item ${activePage === "archive" ? "active" : ""}`}
            onClick={() => changePage("archive")}
          >
            ♡ آرشیو وظایف
          </button>
        </nav>

        <div className="team-card">
          <span>🌷</span>
          <strong>تیم دو نفره ما</strong>
          <p>با هم، قدم به قدم!</p>
          <div className="members">
            <span>س</span>
            <span>ح</span>
          </div>
        </div>
      </aside>

      <section className="main-content">
        <header className="topbar" id="dashboard">
          <div>
            <span className="eyebrow">OUR WORKSPACE ♡</span>
            <h1>سلام، به فضای کاریمون خوش اومدین!</h1>
            <p>آماده‌ایم امروز هم برای رشد پیجمون تلاش کنیم؟ 🌸</p>
          </div>

          <div className="profile">S ♡</div>
        </header>

        {notice && (
          <p
            style={{
              padding: "10px 14px",
              borderRadius: 12,
              background: "#fff",
              color: "#a65f78",
              direction: "rtl",
            }}
          >
            {notice}
            <button
              onClick={() => setNotice("")}
              style={{
                marginRight: 12,
                border: 0,
                background: "transparent",
                cursor: "pointer",
              }}
            >
              ✕
            </button>
          </p>
        )}

        <section className="welcome-card">
          <div>
            <span className="welcome-label">
              A LITTLE PROGRESS EVERY DAY
            </span>
            <h2>کارهای کوچیک، نتیجه‌های قشنگ ✨</h2>
            <p>هر قدمی که برمی‌داریم، پیجمون رو به جلو می‌بره.</p>
          </div>
          <div className="welcome-flower">🌷</div>
        </section>

        <section className="stats">
          <div className="stat-card">
            <span>📋</span>
            <p>کل وظایف فعال</p>
            <strong>{tasks.length}</strong>
          </div>
          <div className="stat-card">
            <span>💗</span>
            <p>انجام‌شده</p>
            <strong>{completed}</strong>
          </div>
          <div className="stat-card">
            <span>📦</span>
            <p>آرشیو</p>
            <strong>{archive.length}</strong>
          </div>
        </section>

        <section className="task-section" id="tasks">
          <div className="section-heading">
            <div>
              <span className="eyebrow">DAILY CHECKLIST</span>
              <h2>چک‌لیست وظایف 🌼</h2>
            </div>
            <span className="task-count">
              {completed} از {tasks.length} انجام شده
            </span>
          </div>

          <div className="progress-track">
            <div
              className="progress-fill"
              style={{ width: `${progress}%` }}
            />
          </div>

          <form className="add-task" onSubmit={addTask}>
            <input
              type="text"
              value={newTask}
              onChange={(e) => setNewTask(e.target.value)}
              placeholder="عنوان وظیفه جدید..."
            />

            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
            >
              {categories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>

            <select
              value={newOwner}
              onChange={(e) => setNewOwner(e.target.value)}
            >
              <option value="من">من</option>
              <option value="حنانه">حنانه</option>
              <option value="مشترک">مشترک</option>
            </select>

            <input
              type="date"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
            />

            <button type="submit">+ افزودن</button>
          </form>

          <div className="task-list">
            {tasks.length === 0 && (
              <p className="empty-message">
                فعلاً وظیفه‌ای وجود نداره. 🌷
              </p>
            )}

            {tasks.map((task) => (
              <div
                className={`task-item ${task.done ? "completed" : ""}`}
                key={task.id}
              >
                {editingId === task.id ? (
                  <form className="edit-form" onSubmit={saveEdit}>
                    <input
                      value={editForm.title || ""}
                      onChange={(e) =>
                        setEditForm({ ...editForm, title: e.target.value })
                      }
                      placeholder="عنوان وظیفه"
                    />

                    <select
                      value={editForm.category}
                      onChange={(e) =>
                        setEditForm({ ...editForm, category: e.target.value })
                      }
                    >
                      {categories.map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                    </select>

                    <select
                      value={editForm.owner}
                      onChange={(e) =>
                        setEditForm({ ...editForm, owner: e.target.value })
                      }
                    >
                      <option value="من">من</option>
                      <option value="حنانه">حنانه</option>
                      <option value="مشترک">مشترک</option>
                    </select>

                    <input
                      type="date"
                      value={editForm.date || ""}
                      onChange={(e) =>
                        setEditForm({ ...editForm, date: e.target.value })
                      }
                    />

                    <div className="edit-actions">
                      <button type="submit" className="save-btn">
                        ذخیره
                      </button>
                      <button
                        type="button"
                        className="cancel-btn"
                        onClick={() => {
                          setEditingId(null);
                          setEditForm({});
                        }}
                      >
                        انصراف
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <input
                      className="task-checkbox"
                      type="checkbox"
                      checked={task.done}
                      onChange={() => toggleTask(task.id)}
                    />

                    <span className="custom-check">
                      {task.done ? "✓" : ""}
                    </span>

                    <div className="task-info">
                      <strong>{task.title}</strong>
                      <small>
                        {task.category}
                        {task.date && ` • موعد: ${task.date}`}
                      </small>
                    </div>

                    <span className="owner">{task.owner}</span>

                    <div className="task-actions">
                      <button title="ویرایش" onClick={() => startEditing(task)}>
                        ✏️
                      </button>
                      <button title="آرشیو" onClick={() => moveToArchive(task.id)}>
                        📦
                      </button>
                      <button title="حذف" onClick={() => deleteTask(task.id)}>
                        🗑️
                      </button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="archive-section" id="archive">
          <div className="section-heading">
            <div>
              <span className="eyebrow">COMPLETED & STORED</span>
              <h2>آرشیو وظایف 📦</h2>
            </div>
            <span className="task-count">{archive.length} وظیفه</span>
          </div>

          {archive.length === 0 ? (
            <p className="empty-message">
              هنوز وظیفه‌ای به آرشیو منتقل نشده. 💗
            </p>
          ) : (
            <div className="task-list">
              {archive.map((task) => (
                <div className="task-item archived" key={task.id}>
                  <span className="archive-icon">📦</span>
                  <div className="task-info">
                    <strong>{task.title}</strong>
                    <small>
                      {task.category} • مسئول: {task.owner}
                      {task.archivedAt && ` • ${task.archivedAt}`}
                    </small>
                  </div>
                  <div className="task-actions">
                    <button
                      title="بازگرداندن"
                      onClick={() => restoreTask(task.id)}
                    >
                      ↩️
                    </button>
                    <button
                      title="حذف دائمی"
                      onClick={() => deleteArchivedTask(task.id)}
                    >
                      🗑️
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="weekly-placeholder" id="weekly">
          <span>🗓️</span>
          <h2>برنامه هفتگی</h2>
          <p>
            این بخش رو در مرحله بعد به تقویم و برنامه‌ریزی هفتگی تبدیل می‌کنیم.
          </p>
        </section>

        <footer>Made with ♡ for RomSeries</footer>
      </section>
    </main>
  );
}

export default function App() {
  return (
    <AuthGate>
      <Dashboard />
    </AuthGate>
  );
}
