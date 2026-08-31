/* =========================================================
   TASKFLOW — COMPLETE APP.JS
   Frontend for Node.js + Express
   Authentication + Tasks + Notifications
========================================================= */

const API_URL = "http://localhost:3000";

let currentUser = null;
let tasks = [];
let currentView = "dashboard";
let currentFilter = "all";
let currentCategory = null;
let editingTaskId = null;


/* =========================================================
   DOM HELPERS
========================================================= */

const $ = (id) => document.getElementById(id);

const qs = (selector) => document.querySelector(selector);

const qsa = (selector) => document.querySelectorAll(selector);


/* =========================================================
   STORAGE
========================================================= */

function getToken() {
    return localStorage.getItem("taskflow_token");
}

function saveToken(token) {
    localStorage.setItem("taskflow_token", token);
}

function removeToken() {
    localStorage.removeItem("taskflow_token");
}

function saveLocalTasks() {
    if (!currentUser) return;

    localStorage.setItem(
        `taskflow_tasks_${currentUser.id}`,
        JSON.stringify(tasks)
    );
}

function loadLocalTasks() {
    if (!currentUser) return;

    const saved = localStorage.getItem(
        `taskflow_tasks_${currentUser.id}`
    );

    tasks = saved ? JSON.parse(saved) : [];
}


/* =========================================================
   NOTIFICATION STORAGE
========================================================= */

function getNotificationReadState() {

    if (!currentUser) {
        return {};
    }

    const saved = localStorage.getItem(
        `taskflow_notifications_${currentUser.id}`
    );

    if (!saved) {
        return {};
    }

    try {
        return JSON.parse(saved);
    } catch {
        return {};
    }
}


function saveNotificationReadState(state) {

    if (!currentUser) return;

    localStorage.setItem(
        `taskflow_notifications_${currentUser.id}`,
        JSON.stringify(state)
    );
}


/* =========================================================
   API HELPER
========================================================= */

async function apiRequest(endpoint, options = {}) {

    const token = getToken();

    const headers = {
        "Content-Type": "application/json",
        ...(options.headers || {})
    };

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    try {

        const response = await fetch(
            `${API_URL}${endpoint}`,
            {
                ...options,
                headers
            }
        );

        let data = {};

        try {
            data = await response.json();
        } catch {
            data = {};
        }

        if (!response.ok) {
            throw new Error(
                data.message || "Something went wrong."
            );
        }

        return data;

    } catch (error) {

        if (
            error.message.includes("Failed to fetch") ||
            error.message.includes("NetworkError")
        ) {
            throw new Error(
                "Cannot connect to TaskFlow server. Make sure your Node.js server is running on port 3000."
            );
        }

        throw error;
    }
}


/* =========================================================
   INITIALIZATION
========================================================= */

document.addEventListener(
    "DOMContentLoaded",
    async () => {

        initializeIcons();

        initializeAuth();

        initializeApp();

        initializeTheme();

        await checkAuthentication();
    }
);


/* =========================================================
   LUCIDE
========================================================= */

function initializeIcons() {

    if (window.lucide) {
        lucide.createIcons();
    }
}


function refreshIcons() {

    if (window.lucide) {
        lucide.createIcons();
    }
}


/* =========================================================
   AUTHENTICATION
========================================================= */

function initializeAuth() {

    $("authTabLogin")?.addEventListener(
        "click",
        () => switchAuthTab("login")
    );

    $("authTabSignup")?.addEventListener(
        "click",
        () => switchAuthTab("signup")
    );

    $("loginForm")?.addEventListener(
        "submit",
        handleLogin
    );

    $("signupForm")?.addEventListener(
        "submit",
        handleSignup
    );
}


function switchAuthTab(type) {

    const loginForm = $("loginForm");
    const signupForm = $("signupForm");

    const loginTab = $("authTabLogin");
    const signupTab = $("authTabSignup");

    if (!loginForm || !signupForm) return;

    if (type === "login") {

        loginForm.classList.remove("hidden");
        signupForm.classList.add("hidden");

        if (loginTab) {
            loginTab.className =
                "rounded-lg py-2.5 text-sm font-semibold bg-blue-600 text-white transition";
        }

        if (signupTab) {
            signupTab.className =
                "rounded-lg py-2.5 text-sm font-semibold text-slate-400 hover:text-white transition";
        }

        hideError("loginError");
        hideError("signupError");

    } else {

        signupForm.classList.remove("hidden");
        loginForm.classList.add("hidden");

        if (signupTab) {
            signupTab.className =
                "rounded-lg py-2.5 text-sm font-semibold bg-blue-600 text-white transition";
        }

        if (loginTab) {
            loginTab.className =
                "rounded-lg py-2.5 text-sm font-semibold text-slate-400 hover:text-white transition";
        }

        hideError("loginError");
        hideError("signupError");
    }
}


/* =========================================================
   SIGN UP
========================================================= */

async function handleSignup(event) {

    event.preventDefault();

    const name = $("signupName").value.trim();
    const email = $("signupEmail").value.trim();
    const password = $("signupPassword").value;
    const confirmPassword =
        $("signupPasswordConfirm").value;

    hideError("signupError");

    if (
        !name ||
        !email ||
        !password ||
        !confirmPassword
    ) {
        showError(
            "signupError",
            "Please fill in all fields."
        );
        return;
    }

    if (password.length < 6) {

        showError(
            "signupError",
            "Password must be at least 6 characters."
        );

        return;
    }

    if (password !== confirmPassword) {

        showError(
            "signupError",
            "Passwords do not match."
        );

        return;
    }

    const button =
        event.target.querySelector(
            'button[type="submit"]'
        );

    setButtonLoading(
        button,
        "Creating account..."
    );

    try {

        const data =
            await apiRequest(
                "/api/auth/signup",
                {
                    method: "POST",
                    body: JSON.stringify({
                        name,
                        email,
                        password
                    })
                }
            );

        saveToken(data.token);

        currentUser = data.user;

        loadLocalTasks();

        showToast(
            "Account created successfully!",
            "success"
        );

        $("signupForm").reset();

        showDashboard();

    } catch (error) {

        showError(
            "signupError",
            error.message
        );

    } finally {

        resetButton(
            button,
            "Create Account",
            "arrow-right"
        );
    }
}


/* =========================================================
   LOGIN
========================================================= */

async function handleLogin(event) {

    event.preventDefault();

    const email =
        $("loginEmail").value.trim();

    const password =
        $("loginPassword").value;

    hideError("loginError");

    if (!email || !password) {

        showError(
            "loginError",
            "Please enter your email and password."
        );

        return;
    }

    const button =
        event.target.querySelector(
            'button[type="submit"]'
        );

    setButtonLoading(
        button,
        "Logging in..."
    );

    try {

        const data =
            await apiRequest(
                "/api/auth/login",
                {
                    method: "POST",
                    body: JSON.stringify({
                        email,
                        password
                    })
                }
            );

        saveToken(data.token);

        currentUser = data.user;

        loadLocalTasks();

        showToast(
            "Welcome back, " +
            currentUser.name +
            "!",
            "success"
        );

        $("loginForm").reset();

        showDashboard();

    } catch (error) {

        showError(
            "loginError",
            error.message
        );

    } finally {

        resetButton(
            button,
            "Log In",
            "arrow-right"
        );
    }
}


/* =========================================================
   CHECK AUTHENTICATION
========================================================= */

async function checkAuthentication() {

    const token = getToken();

    if (!token) {

        showAuth();

        return;
    }

    try {

        const data =
            await apiRequest(
                "/api/auth/me"
            );

        currentUser =
            data.user;

        loadLocalTasks();

        showDashboard();

    } catch (error) {

        removeToken();

        currentUser = null;

        showAuth();
    }
}


/* =========================================================
   SHOW AUTH / DASHBOARD
========================================================= */

function showAuth() {

    $("authScreen")?.classList.remove(
        "hidden"
    );

    $("appShell")?.classList.add(
        "hidden"
    );
}


function showDashboard() {

    $("authScreen")?.classList.add(
        "hidden"
    );

    $("appShell")?.classList.remove(
        "hidden"
    );

    updateUserInterface();

    updateGreeting();

    updateDate();

    renderTasks();

    updateStats();

    updateCategoryCounts();

    initializeNotifications();

    updateNotifications();

    refreshIcons();
}


/* =========================================================
   USER UI
========================================================= */

function updateUserInterface() {

    if (!currentUser) return;

    const name =
        currentUser.name || "User";

    const email =
        currentUser.email || "";

    const initial =
        name.charAt(0).toUpperCase();

    if ($("sidebarUserName")) {
        $("sidebarUserName").textContent =
            name;
    }

    if ($("sidebarUserEmail")) {
        $("sidebarUserEmail").textContent =
            email;
    }

    if ($("sidebarUserInitial")) {
        $("sidebarUserInitial").textContent =
            initial;
    }

    if ($("settingsName")) {
        $("settingsName").value =
            name;
    }

    if ($("settingsEmail")) {
        $("settingsEmail").value =
            email;
    }
}


/* =========================================================
   GREETING
========================================================= */

function updateGreeting() {

    if (!currentUser) return;

    const hour =
        new Date().getHours();

    let greeting =
        "Good evening";

    if (hour < 12) {

        greeting =
            "Good morning";

    } else if (hour < 18) {

        greeting =
            "Good afternoon";
    }

    if ($("greetingTitle")) {

        $("greetingTitle").textContent =
            `${greeting}, ${currentUser.name} 👋`;
    }
}


function updateDate() {

    const date =
        new Date();

    const formatted =
        date.toLocaleDateString(
            "en-US",
            {
                weekday: "long",
                month: "long",
                day: "numeric"
            }
        );

    if ($("currentDate")) {

        $("currentDate").textContent =
            formatted;
    }
}


/* =========================================================
   APP INITIALIZATION
========================================================= */

function initializeApp() {

    $("openSidebar")?.addEventListener(
        "click",
        openSidebar
    );

    $("closeSidebar")?.addEventListener(
        "click",
        closeSidebar
    );

    $("sidebarOverlay")?.addEventListener(
        "click",
        closeSidebar
    );


    /* Navigation */

    qsa(".nav-item").forEach(button => {

        button.addEventListener(
            "click",
            () => {

                const view =
                    button.dataset.view;

                currentCategory = null;

                setView(view);

                closeSidebar();
            }
        );
    });


    /* Categories */

    qsa(".list-btn").forEach(button => {

        button.addEventListener(
            "click",
            () => {

                currentCategory =
                    button.dataset.category;

                currentView =
                    "category";

                currentFilter =
                    "all";

                updateNavigationState();

                renderTasks();

                updateStats();

                updateCategoryCounts();

                closeSidebar();
            }
        );
    });


    /* Filters */

    qsa(".filter-btn").forEach(button => {

        button.addEventListener(
            "click",
            () => {

                currentFilter =
                    button.dataset.filter;

                renderTasks();

                updateStats();

                updateFilterButtons();
            }
        );
    });


    /* Add task */

    $("addTaskBtn")?.addEventListener(
        "click",
        openTaskModal
    );

    $("emptyAddTask")?.addEventListener(
        "click",
        openTaskModal
    );


    /* Task modal */

    $("closeModal")?.addEventListener(
        "click",
        closeTaskModal
    );

    $("cancelModal")?.addEventListener(
        "click",
        closeTaskModal
    );

    $("taskModal")?.addEventListener(
        "click",
        event => {

            if (
                event.target ===
                $("taskModal")
            ) {
                closeTaskModal();
            }
        }
    );

    $("taskForm")?.addEventListener(
        "submit",
        handleTaskSubmit
    );


    /* Settings */

    $("navSettings")?.addEventListener(
        "click",
        openSettings
    );

    $("sidebarProfileBtn")?.addEventListener(
        "click",
        openSettings
    );

    $("closeSettingsModal")?.addEventListener(
        "click",
        closeSettings
    );

    $("doneSettingsBtn")?.addEventListener(
        "click",
        closeSettings
    );

    $("settingsModal")?.addEventListener(
        "click",
        event => {

            if (
                event.target ===
                $("settingsModal")
            ) {
                closeSettings();
            }
        }
    );


    /* Profile */

    $("profileForm")?.addEventListener(
        "submit",
        handleProfileUpdate
    );


    /* Password */

    $("passwordForm")?.addEventListener(
        "submit",
        handlePasswordChange
    );


    /* Delete */

    $("deleteAccountBtn")?.addEventListener(
        "click",
        deleteAccount
    );


    /* Logout */

    $("logoutBtn")?.addEventListener(
        "click",
        logout
    );

    $("settingsLogoutBtn")?.addEventListener(
        "click",
        logout
    );


    /* Theme */

    $("themeToggle")?.addEventListener(
        "click",
        toggleTheme
    );

    $("settingsThemeToggle")?.addEventListener(
        "click",
        toggleTheme
    );


    /* Search */

    initializeSearch();


    /* Notifications */

    initializeNotifications();


    /* Keyboard */

    document.addEventListener(
        "keydown",
        handleKeyboardShortcuts
    );
}


/* =========================================================
   SIDEBAR
========================================================= */

function openSidebar() {

    $("sidebar")?.classList.remove(
        "-translate-x-full"
    );

    $("sidebarOverlay")?.classList.remove(
        "hidden"
    );
}


function closeSidebar() {

    if (window.innerWidth >= 1024) {
        return;
    }

    $("sidebar")?.classList.add(
        "-translate-x-full"
    );

    $("sidebarOverlay")?.classList.add(
        "hidden"
    );
}


/* =========================================================
   VIEW SYSTEM
========================================================= */

function setView(view) {

    currentView =
        view;

    currentFilter =
        "all";

    renderTasks();

    updateStats();

    updateNavigationState();

    updateFilterButtons();

    updateViewTitle();
}


function updateNavigationState() {

    qsa(".nav-item").forEach(button => {

        button.classList.remove(
            "bg-blue-600/10",
            "text-blue-400"
        );

        button.classList.add(
            "text-slate-400"
        );
    });

    const activeButton =
        qs(
            `.nav-item[data-view="${currentView}"]`
        );

    if (activeButton) {

        activeButton.classList.remove(
            "text-slate-400"
        );

        activeButton.classList.add(
            "bg-blue-600/10",
            "text-blue-400"
        );
    }
}


function updateViewTitle() {

    const title =
        $("taskListTitle");

    const subtitle =
        $("taskListSubtitle");

    if (!title || !subtitle) {
        return;
    }

    if (currentView === "dashboard") {

        title.textContent =
            "My Tasks";

        subtitle.textContent =
            "Manage your tasks and stay organized.";

    } else if (currentView === "active") {

        title.textContent =
            "Active Tasks";

        subtitle.textContent =
            "Tasks that still need your attention.";

    } else if (currentView === "high") {

        title.textContent =
            "Important Tasks";

        subtitle.textContent =
            "Your highest priority tasks.";

    } else if (currentView === "today") {

        title.textContent =
            "Today's Tasks";

        subtitle.textContent =
            "Everything due today.";

    } else if (currentView === "upcoming") {

        title.textContent =
            "Upcoming Tasks";

        subtitle.textContent =
            "Tasks coming up soon.";

    } else if (currentView === "category") {

        const label =
            currentCategory
                ? capitalize(currentCategory)
                : "Category";

        title.textContent =
            `${label} Tasks`;

        subtitle.textContent =
            `Tasks in your ${label.toLowerCase()} list.`;
    }
}


/* =========================================================
   TASK MODAL
========================================================= */

function openTaskModal(task = null) {

    const modal =
        $("taskModal");

    if (!modal) return;

    editingTaskId =
        task
            ? task.id
            : null;

    const title =
        modal.querySelector("h3");

    const submitButton =
        modal.querySelector(
            'button[type="submit"]'
        );

    if (task) {

        if (title) {
            title.textContent =
                "Edit Task";
        }

        if (submitButton) {
            submitButton.textContent =
                "Save Changes";
        }

        $("taskTitle").value =
            task.title || "";

        $("taskDescription").value =
            task.description || "";

        $("taskPriority").value =
            task.priority || "medium";

        $("taskDueDate").value =
            task.dueDate || "";

        $("taskCategory").value =
            task.category || "work";

    } else {

        if (title) {
            title.textContent =
                "Create New Task";
        }

        if (submitButton) {
            submitButton.textContent =
                "Create Task";
        }

        $("taskForm").reset();

        $("taskPriority").value =
            "medium";

        $("taskCategory").value =
            currentCategory || "work";
    }

    modal.classList.remove(
        "hidden"
    );

    modal.classList.add(
        "flex"
    );

    setTimeout(() => {

        $("taskTitle")?.focus();

    }, 100);

    refreshIcons();
}


function closeTaskModal() {

    const modal =
        $("taskModal");

    if (!modal) return;

    modal.classList.add(
        "hidden"
    );

    modal.classList.remove(
        "flex"
    );

    editingTaskId =
        null;

    $("taskForm")?.reset();
}


/* =========================================================
   CREATE / EDIT TASK
========================================================= */

function handleTaskSubmit(event) {

    event.preventDefault();

    if (!currentUser) {

        showToast(
            "Please log in first.",
            "error"
        );

        return;
    }

    const title =
        $("taskTitle").value.trim();

    const description =
        $("taskDescription").value.trim();

    const priority =
        $("taskPriority").value;

    const dueDate =
        $("taskDueDate").value;

    const category =
        $("taskCategory").value;

    if (!title) {

        showToast(
            "Task title is required.",
            "error"
        );

        return;
    }


    if (editingTaskId) {

        const task =
            tasks.find(
                task =>
                    task.id ===
                    editingTaskId
            );

        if (task) {

            task.title =
                title;

            task.description =
                description;

            task.priority =
                priority;

            task.dueDate =
                dueDate;

            task.category =
                category;

            task.updatedAt =
                new Date().toISOString();
        }

        showToast(
            "Task updated!",
            "success"
        );

    } else {

        const newTask = {

            id:
                Date.now().toString(),

            userId:
                currentUser.id,

            title,

            description,

            priority,

            dueDate,

            category,

            completed:
                false,

            createdAt:
                new Date().toISOString(),

            updatedAt:
                new Date().toISOString()
        };

        tasks.unshift(
            newTask
        );

        showToast(
            "Task created!",
            "success"
        );
    }

    saveLocalTasks();

    closeTaskModal();

    renderTasks();

    updateStats();

    updateCategoryCounts();

    updateNotifications();
}


/* =========================================================
   TASK FILTERING
========================================================= */

function getFilteredTasks() {

    let result =
        [...tasks];

    if (currentCategory) {

        result =
            result.filter(
                task =>
                    task.category ===
                    currentCategory
            );
    }

    if (currentView === "active") {

        result =
            result.filter(
                task =>
                    !task.completed
            );

    } else if (currentView === "high") {

        result =
            result.filter(
                task =>
                    task.priority ===
                    "high"
            );

    } else if (currentView === "today") {

        const today =
            getDateString(
                new Date()
            );

        result =
            result.filter(
                task =>
                    task.dueDate ===
                    today
            );

    } else if (currentView === "upcoming") {

        const today =
            new Date();

        today.setHours(
            0,
            0,
            0,
            0
        );

        result =
            result.filter(
                task => {

                    if (!task.dueDate) {
                        return false;
                    }

                    const date =
                        new Date(
                            `${task.dueDate}T00:00:00`
                        );

                    return date >= today;
                }
            );
    }


    if (currentFilter === "active") {

        result =
            result.filter(
                task =>
                    !task.completed
            );

    } else if (
        currentFilter ===
        "completed"
    ) {

        result =
            result.filter(
                task =>
                    task.completed
            );

    } else if (
        currentFilter ===
        "high"
    ) {

        result =
            result.filter(
                task =>
                    task.priority ===
                    "high"
            );
    }

    return result;
}


/* =========================================================
   RENDER TASKS
========================================================= */

function renderTasks() {

    const container =
        $("taskList");

    if (!container) return;

    updateViewTitle();

    const filtered =
        getFilteredTasks();

    container.innerHTML =
        "";

    if (filtered.length === 0) {

        container.innerHTML = `

            <div
                id="emptyState"
                class="bg-slate-900 border border-slate-800
                       border-dashed rounded-2xl
                       py-16 px-6 text-center"
            >

                <div
                    class="w-16 h-16 mx-auto mb-5
                           rounded-2xl bg-slate-800
                           flex items-center justify-center"
                >
                    <i
                        data-lucide="clipboard-check"
                        class="w-8 h-8 text-slate-500"
                    ></i>
                </div>

                <h4 class="text-lg font-semibold">
                    No tasks found
                </h4>

                <p
                    class="text-sm text-slate-500 mt-2
                           max-w-sm mx-auto"
                >
                    ${
                        tasks.length === 0
                            ? "Create your first task and start organizing your day."
                            : "Try changing your filters or create a new task."
                    }
                </p>

                <button
                    id="emptyAddTask"
                    type="button"
                    class="mt-5 text-blue-400
                           hover:text-blue-300
                           text-sm font-medium"
                >
                    + Create a task
                </button>

            </div>
        `;

        $("emptyAddTask")?.addEventListener(
            "click",
            openTaskModal
        );

        refreshIcons();

        return;
    }

    filtered.forEach(task => {

        container.appendChild(
            createTaskElement(task)
        );
    });

    refreshIcons();
}


/* =========================================================
   TASK ELEMENT
========================================================= */

function createTaskElement(task) {

    const wrapper =
        document.createElement(
            "div"
        );

    wrapper.className =
        "group bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 hover:border-slate-700 transition";

    const priorityConfig = {

        low: {
            label: "Low",
            classes:
                "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
        },

        medium: {
            label: "Medium",
            classes:
                "bg-amber-500/10 text-amber-400 border-amber-500/20"
        },

        high: {
            label: "High",
            classes:
                "bg-red-500/10 text-red-400 border-red-500/20"
        }
    };

    const priority =
        priorityConfig[
            task.priority
        ] ||
        priorityConfig.medium;

    const categoryIcons = {

        work: "💻",
        learning: "📚",
        personal: "🏠"
    };

    const dueText =
        task.dueDate
            ? formatDate(task.dueDate)
            : "No due date";

    wrapper.innerHTML = `

        <div class="flex items-start gap-4">

            <button
                type="button"
                data-action="toggle"
                class="
                    mt-1 w-6 h-6 shrink-0
                    rounded-full border-2
                    ${
                        task.completed
                            ? "bg-blue-600 border-blue-600"
                            : "border-slate-600 hover:border-blue-500"
                    }
                    flex items-center justify-center
                    transition
                "
                title="${
                    task.completed
                        ? "Mark as active"
                        : "Mark as completed"
                }"
            >
                ${
                    task.completed
                        ? '<i data-lucide="check" class="w-3.5 h-3.5"></i>'
                        : ""
                }
            </button>

            <div class="min-w-0 flex-1">

                <div
                    class="flex flex-col sm:flex-row
                           sm:items-start
                           sm:justify-between
                           gap-3"
                >

                    <div class="min-w-0">

                        <h4
                            class="
                                font-semibold
                                break-words
                                ${
                                    task.completed
                                        ? "line-through text-slate-500"
                                        : ""
                                }
                            "
                        >
                            ${escapeHtml(task.title)}
                        </h4>

                        ${
                            task.description
                                ? `
                                    <p
                                        class="
                                            text-sm
                                            text-slate-500
                                            mt-1
                                            break-words
                                        "
                                    >
                                        ${escapeHtml(task.description)}
                                    </p>
                                  `
                                : ""
                        }

                    </div>

                    <div
                        class="flex items-center gap-2 shrink-0"
                    >

                        <button
                            type="button"
                            data-action="edit"
                            class="
                                p-2 rounded-lg
                                text-slate-500
                                hover:text-white
                                hover:bg-slate-800
                                transition
                            "
                            title="Edit task"
                        >
                            <i
                                data-lucide="pencil"
                                class="w-4 h-4"
                            ></i>
                        </button>

                        <button
                            type="button"
                            data-action="delete"
                            class="
                                p-2 rounded-lg
                                text-slate-500
                                hover:text-red-400
                                hover:bg-red-500/10
                                transition
                            "
                            title="Delete task"
                        >
                            <i
                                data-lucide="trash-2"
                                class="w-4 h-4"
                            ></i>
                        </button>

                    </div>

                </div>

                <div
                    class="flex flex-wrap items-center gap-2 mt-4"
                >

                    <span
                        class="
                            inline-flex
                            items-center
                            px-2.5 py-1
                            rounded-lg
                            border
                            text-xs
                            font-medium
                            ${priority.classes}
                        "
                    >
                        ${priority.label}
                    </span>

                    <span
                        class="
                            inline-flex
                            items-center
                            gap-1.5
                            px-2.5 py-1
                            rounded-lg
                            bg-slate-800
                            text-slate-400
                            text-xs
                        "
                    >
                        ${
                            categoryIcons[
                                task.category
                            ] || "📁"
                        }

                        ${capitalize(
                            task.category ||
                            "Other"
                        )}
                    </span>

                    <span
                        class="
                            inline-flex
                            items-center
                            gap-1.5
                            px-2.5 py-1
                            rounded-lg
                            bg-slate-800
                            text-slate-500
                            text-xs
                        "
                    >
                        <i
                            data-lucide="calendar"
                            class="w-3.5 h-3.5"
                        ></i>

                        ${dueText}
                    </span>

                </div>

            </div>

        </div>
    `;


    wrapper
        .querySelector(
            '[data-action="toggle"]'
        )
        ?.addEventListener(
            "click",
            () =>
                toggleTask(
                    task.id
                )
        );


    wrapper
        .querySelector(
            '[data-action="edit"]'
        )
        ?.addEventListener(
            "click",
            () =>
                openTaskModal(
                    task
                )
        );


    wrapper
        .querySelector(
            '[data-action="delete"]'
        )
        ?.addEventListener(
            "click",
            () =>
                deleteTask(
                    task.id
                )
        );


    return wrapper;
}


/* =========================================================
   TOGGLE TASK
========================================================= */

function toggleTask(id) {

    const task =
        tasks.find(
            task =>
                task.id === id
        );

    if (!task) return;

    task.completed =
        !task.completed;

    task.updatedAt =
        new Date().toISOString();

    saveLocalTasks();

    renderTasks();

    updateStats();

    updateCategoryCounts();

    updateNotifications();

    showToast(
        task.completed
            ? "Task completed! 🎉"
            : "Task marked as active.",
        "success"
    );
}


/* =========================================================
   DELETE TASK
========================================================= */

function deleteTask(id) {

    const task =
        tasks.find(
            task =>
                task.id === id
        );

    if (!task) return;

    const confirmed =
        confirm(
            `Delete "${task.title}"?`
        );

    if (!confirmed) return;

    tasks =
        tasks.filter(
            task =>
                task.id !== id
        );

    saveLocalTasks();

    renderTasks();

    updateStats();

    updateCategoryCounts();

    updateNotifications();

    showToast(
        "Task deleted.",
        "success"
    );
}


/* =========================================================
   STATS
========================================================= */

function updateStats() {

    const total =
        tasks.length;

    const completed =
        tasks.filter(
            task =>
                task.completed
        ).length;

    const pending =
        total -
        completed;

    const percentage =
        total === 0
            ? 0
            : Math.round(
                (completed / total) *
                100
            );

    if ($("totalTasks")) {

        $("totalTasks").textContent =
            total;
    }

    if ($("completedTasks")) {

        $("completedTasks").textContent =
            completed;
    }

    if ($("pendingTasks")) {

        $("pendingTasks").textContent =
            pending;
    }

    if ($("progressPercentage")) {

        $("progressPercentage").textContent =
            `${percentage}%`;
    }

    if ($("progressBar")) {

        $("progressBar").style.width =
            `${percentage}%`;
    }

    const activeTasks =
        tasks.filter(
            task =>
                !task.completed
        ).length;

    if ($("sidebarTaskCount")) {

        $("sidebarTaskCount").textContent =
            activeTasks;
    }
}


/* =========================================================
   CATEGORY COUNTS
========================================================= */

function updateCategoryCounts() {

    qsa(".list-btn").forEach(
        button => {

            const category =
                button.dataset.category;

            const count =
                tasks.filter(
                    task =>
                        task.category ===
                            category &&
                        !task.completed
                ).length;

            const countElement =
                button.querySelector(
                    ".list-btn-count"
                );

            if (countElement) {

                countElement.textContent =
                    count;
            }
        }
    );
}


/* =========================================================
   FILTER BUTTONS
========================================================= */

function updateFilterButtons() {

    qsa(".filter-btn").forEach(
        button => {

            const active =
                button.dataset.filter ===
                currentFilter;

            button.classList.remove(
                "bg-blue-600/10",
                "text-blue-400"
            );

            button.classList.add(
                "text-slate-400"
            );

            if (active) {

                button.classList.remove(
                    "text-slate-400"
                );

                button.classList.add(
                    "bg-blue-600/10",
                    "text-blue-400"
                );
            }
        }
    );
}


/* =========================================================
   NOTIFICATION SYSTEM
========================================================= */

function initializeNotifications() {

    const button =
        $("notificationBtn");

    const panel =
        $("notificationPanel");

    const markAll =
        $("markAllNotificationsRead");


    if (button && !button.dataset.initialized) {

        button.dataset.initialized =
            "true";

        button.addEventListener(
            "click",
            event => {

                event.stopPropagation();

                toggleNotificationPanel();
            }
        );
    }


    if (
        markAll &&
        !markAll.dataset.initialized
    ) {

        markAll.dataset.initialized =
            "true";

        markAll.addEventListener(
            "click",
            event => {

                event.stopPropagation();

                markAllNotificationsRead();
            }
        );
    }


    if (
        panel &&
        !panel.dataset.initialized
    ) {

        panel.dataset.initialized =
            "true";

        panel.addEventListener(
            "click",
            event => {
                event.stopPropagation();
            }
        );
    }


    if (
        !document.body.dataset.notificationClick
    ) {

        document.body.dataset.notificationClick =
            "true";

        document.addEventListener(
            "click",
            () => {

                closeNotificationPanel();
            }
        );
    }


    updateNotifications();
}


/* =========================================================
   BUILD NOTIFICATIONS
========================================================= */

function getNotifications() {

    if (!currentUser) {
        return [];
    }

    const notifications = [];

    const today =
        getDateString(
            new Date()
        );

    const readState =
        getNotificationReadState();


    /* -----------------------------------------
       OVERDUE TASKS
    ----------------------------------------- */

    tasks.forEach(task => {

        if (
            !task.completed &&
            task.dueDate &&
            task.dueDate < today
        ) {

            const id =
                `overdue-${task.id}`;

            notifications.push({

                id,

                type:
                    "overdue",

                icon:
                    "alert-circle",

                title:
                    "Overdue task",

                message:
                    `"${task.title}" is overdue.`,

                time:
                    formatDate(
                        task.dueDate
                    ),

                unread:
                    !readState[id],

                taskId:
                    task.id
            });
        }
    });


    /* -----------------------------------------
       DUE TODAY
    ----------------------------------------- */

    tasks.forEach(task => {

        if (
            !task.completed &&
            task.dueDate === today
        ) {

            const id =
                `today-${task.id}`;

            notifications.push({

                id,

                type:
                    "today",

                icon:
                    "calendar-clock",

                title:
                    "Task due today",

                message:
                    `"${task.title}" is due today.`,

                time:
                    "Today",

                unread:
                    !readState[id],

                taskId:
                    task.id
            });
        }
    });


    /* -----------------------------------------
       HIGH PRIORITY
    ----------------------------------------- */

    tasks.forEach(task => {

        if (
            !task.completed &&
            task.priority === "high"
        ) {

            const id =
                `high-${task.id}`;

            notifications.push({

                id,

                type:
                    "high",

                icon:
                    "flame",

                title:
                    "High priority task",

                message:
                    `"${task.title}" needs your attention.`,

                time:
                    task.dueDate
                        ? formatDate(
                            task.dueDate
                        )
                        : "No due date",

                unread:
                    !readState[id],

                taskId:
                    task.id
            });
        }
    });


    /* -----------------------------------------
       RECENTLY COMPLETED
    ----------------------------------------- */

    tasks.forEach(task => {

        if (!task.completed) {
            return;
        }

        if (!task.updatedAt) {
            return;
        }

        const updated =
            new Date(
                task.updatedAt
            );

        const now =
            new Date();

        const difference =
            now.getTime() -
            updated.getTime();

        const oneDay =
            24 * 60 * 60 * 1000;

        if (difference <= oneDay) {

            const id =
                `completed-${task.id}`;

            notifications.push({

                id,

                type:
                    "completed",

                icon:
                    "check-circle-2",

                title:
                    "Task completed",

                message:
                    `You completed "${task.title}". 🎉`,

                time:
                    formatRelativeTime(
                        updated
                    ),

                unread:
                    !readState[id],

                taskId:
                    task.id
            });
        }
    });


    return notifications;
}


/* =========================================================
   UPDATE NOTIFICATIONS
========================================================= */

function updateNotifications() {

    const notifications =
        getNotifications();

    const unreadCount =
        notifications.filter(
            notification =>
                notification.unread
        ).length;


    /* Badge */

    const badge =
        $("notificationBadge");

    if (badge) {

        if (unreadCount > 0) {

            badge.textContent =
                unreadCount > 99
                    ? "99+"
                    : unreadCount;

            badge.classList.remove(
                "hidden"
            );

        } else {

            badge.classList.add(
                "hidden"
            );
        }
    }


    /* Notification list */

    renderNotifications(
        notifications
    );
}


/* =========================================================
   RENDER NOTIFICATIONS
========================================================= */

function renderNotifications(
    notifications
) {

    const container =
        $("notificationList");

    if (!container) {
        return;
    }


    if (notifications.length === 0) {

        container.innerHTML = `

            <div
                class="
                    px-6 py-10
                    text-center
                "
            >

                <div
                    class="
                        w-12 h-12
                        mx-auto mb-3
                        rounded-full
                        bg-slate-800
                        flex items-center
                        justify-center
                    "
                >
                    <i
                        data-lucide="bell-off"
                        class="
                            w-5 h-5
                            text-slate-500
                        "
                    ></i>
                </div>

                <p
                    class="
                        text-sm
                        font-medium
                        text-slate-300
                    "
                >
                    You're all caught up
                </p>

                <p
                    class="
                        text-xs
                        text-slate-500
                        mt-1
                    "
                >
                    No new notifications.
                </p>

            </div>
        `;

        refreshIcons();

        return;
    }


    container.innerHTML =
        notifications
            .map(
                notification =>
                    createNotificationHTML(
                        notification
                    )
            )
            .join("");


    container
        .querySelectorAll(
            "[data-notification-id]"
        )
        .forEach(element => {

            element.addEventListener(
                "click",
                () => {

                    const id =
                        element.dataset
                            .notificationId;

                    handleNotificationClick(
                        id
                    );
                }
            );
        });


    refreshIcons();
}


/* =========================================================
   NOTIFICATION HTML
========================================================= */

function createNotificationHTML(
    notification
) {

    let iconBackground =
        "bg-blue-500/10";

    let iconColor =
        "text-blue-400";


    if (
        notification.type ===
        "overdue"
    ) {

        iconBackground =
            "bg-red-500/10";

        iconColor =
            "text-red-400";

    } else if (
        notification.type ===
        "today"
    ) {

        iconBackground =
            "bg-amber-500/10";

        iconColor =
            "text-amber-400";

    } else if (
        notification.type ===
        "high"
    ) {

        iconBackground =
            "bg-orange-500/10";

        iconColor =
            "text-orange-400";

    } else if (
        notification.type ===
        "completed"
    ) {

        iconBackground =
            "bg-emerald-500/10";

        iconColor =
            "text-emerald-400";
    }


    return `

        <button
            type="button"
            data-notification-id="${escapeHtml(
                notification.id
            )}"
            class="
                w-full
                text-left
                px-4 py-3
                flex items-start
                gap-3
                border-b
                border-slate-800
                hover:bg-slate-800/60
                transition
                ${
                    notification.unread
                        ? "bg-blue-500/[0.03]"
                        : ""
                }
            "
        >

            <div
                class="
                    w-9 h-9
                    rounded-xl
                    shrink-0
                    flex items-center
                    justify-center
                    ${iconBackground}
                "
            >
                <i
                    data-lucide="${notification.icon}"
                    class="
                        w-4 h-4
                        ${iconColor}
                    "
                ></i>
            </div>


            <div
                class="
                    min-w-0
                    flex-1
                "
            >

                <div
                    class="
                        flex items-center
                        justify-between
                        gap-2
                    "
                >

                    <p
                        class="
                            text-sm
                            font-semibold
                            text-slate-200
                        "
                    >
                        ${escapeHtml(
                            notification.title
                        )}
                    </p>

                    ${
                        notification.unread
                            ? `
                                <span
                                    class="
                                        w-2 h-2
                                        rounded-full
                                        bg-blue-500
                                        shrink-0
                                    "
                                ></span>
                              `
                            : ""
                    }

                </div>


                <p
                    class="
                        text-xs
                        text-slate-500
                        mt-1
                        leading-relaxed
                    "
                >
                    ${escapeHtml(
                        notification.message
                    )}
                </p>


                <p
                    class="
                        text-[11px]
                        text-slate-600
                        mt-1.5
                    "
                >
                    ${escapeHtml(
                        notification.time
                    )}
                </p>

            </div>

        </button>
    `;
}


/* =========================================================
   NOTIFICATION PANEL
========================================================= */

function toggleNotificationPanel() {

    const panel =
        $("notificationPanel");

    if (!panel) {
        return;
    }

    const isHidden =
        panel.classList.contains(
            "hidden"
        );

    if (isHidden) {

        openNotificationPanel();

    } else {

        closeNotificationPanel();
    }
}


function openNotificationPanel() {

    const panel =
        $("notificationPanel");

    if (!panel) return;

    panel.classList.remove(
        "hidden"
    );

    panel.classList.add(
        "block"
    );

    refreshIcons();
}


function closeNotificationPanel() {

    const panel =
        $("notificationPanel");

    if (!panel) return;

    panel.classList.add(
        "hidden"
    );

    panel.classList.remove(
        "block"
    );
}


/* =========================================================
   NOTIFICATION CLICK
========================================================= */

function handleNotificationClick(
    notificationId
) {

    const notifications =
        getNotifications();

    const notification =
        notifications.find(
            item =>
                item.id ===
                notificationId
        );

    if (!notification) {
        return;
    }


    const readState =
        getNotificationReadState();

    readState[
        notificationId
    ] = true;

    saveNotificationReadState(
        readState
    );

    updateNotifications();


    /* Go to the related task */

    if (notification.taskId) {

        const task =
            tasks.find(
                task =>
                    task.id ===
                    notification.taskId
            );

        if (task) {

            currentCategory =
                null;

            currentView =
                "dashboard";

            currentFilter =
                "all";

            renderTasks();

            updateStats();

            updateNavigationState();

            updateFilterButtons();

            setTimeout(
                () => {

                    highlightTask(
                        task.id
                    );

                },
                100
            );
        }
    }

    closeNotificationPanel();
}


/* =========================================================
   HIGHLIGHT TASK
========================================================= */

function highlightTask(id) {

    const taskList =
        $("taskList");

    if (!taskList) return;

    const taskElements =
        taskList.children;

    for (
        let i = 0;
        i < taskElements.length;
        i++
    ) {

        const element =
            taskElements[i];

        const buttons =
            element.querySelectorAll(
                "[data-action]"
            );

        const task =
            tasks.find(
                task =>
                    task.id === id
            );

        if (!task) {
            return;
        }

        const title =
            element.querySelector(
                "h4"
            );

        if (
            title &&
            title.textContent.trim() ===
                task.title
        ) {

            element.classList.add(
                "ring-2",
                "ring-blue-500/50"
            );

            element.scrollIntoView({
                behavior: "smooth",
                block: "center"
            });

            setTimeout(
                () => {

                    element.classList.remove(
                        "ring-2",
                        "ring-blue-500/50"
                    );

                },
                2000
            );

            break;
        }
    }
}


/* =========================================================
   MARK ALL NOTIFICATIONS READ
========================================================= */

function markAllNotificationsRead() {

    const notifications =
        getNotifications();

    const readState =
        getNotificationReadState();

    notifications.forEach(
        notification => {

            readState[
                notification.id
            ] = true;
        }
    );

    saveNotificationReadState(
        readState
    );

    updateNotifications();

    showToast(
        "All notifications marked as read.",
        "success"
    );
}


/* =========================================================
   SEARCH
========================================================= */

function initializeSearch() {

    const input =
        $("searchInput");

    if (!input) return;

    input.addEventListener(
        "input",
        handleSearch
    );

    $("clearSearchBtn")?.addEventListener(
        "click",
        () => {

            input.value = "";

            handleSearch();

            input.focus();
        }
    );
}


function handleSearch() {

    const query =
        $("searchInput")
            ?.value
            .trim()
            .toLowerCase();

    const clearButton =
        $("clearSearchBtn");

    const hint =
        $("searchHint");

    const resultHint =
        $("searchResultsHint");


    if (query) {

        clearButton?.classList.remove(
            "hidden"
        );

        hint?.classList.add(
            "hidden"
        );

        const results =
            tasks.filter(
                task => {

                    return (

                        task.title
                            .toLowerCase()
                            .includes(
                                query
                            ) ||

                        (
                            task.description ||
                            ""
                        )
                            .toLowerCase()
                            .includes(
                                query
                            ) ||

                        (
                            task.category ||
                            ""
                        )
                            .toLowerCase()
                            .includes(
                                query
                            )
                    );
                }
            );


        if (resultHint) {

            resultHint.classList.remove(
                "hidden"
            );

            resultHint.textContent =
                `${results.length} result${
                    results.length === 1
                        ? ""
                        : "s"
                } found`;
        }

        renderSearchResults(
            results
        );

    } else {

        clearButton?.classList.add(
            "hidden"
        );

        hint?.classList.remove(
            "hidden"
        );

        resultHint?.classList.add(
            "hidden"
        );

        renderTasks();
    }
}


function renderSearchResults(
    results
) {

    const container =
        $("taskList");

    if (!container) return;

    container.innerHTML =
        "";

    if (results.length === 0) {

        container.innerHTML = `

            <div
                class="
                    bg-slate-900
                    border border-slate-800
                    border-dashed
                    rounded-2xl
                    py-14 px-6
                    text-center
                "
            >

                <div
                    class="
                        w-14 h-14
                        mx-auto mb-4
                        rounded-2xl
                        bg-slate-800
                        flex items-center
                        justify-center
                    "
                >
                    <i
                        data-lucide="search-x"
                        class="
                            w-7 h-7
                            text-slate-500
                        "
                    ></i>
                </div>

                <h4 class="font-semibold">
                    No matching tasks
                </h4>

                <p
                    class="
                        text-sm
                        text-slate-500
                        mt-2
                    "
                >
                    Try another search term.
                </p>

            </div>
        `;

        refreshIcons();

        return;
    }

    results.forEach(
        task => {

            container.appendChild(
                createTaskElement(
                    task
                )
            );
        }
    );

    refreshIcons();
}


/* =========================================================
   SETTINGS
========================================================= */

function openSettings() {

    const modal =
        $("settingsModal");

    if (!modal) return;

    updateUserInterface();

    clearMessage(
        "profileFormMsg"
    );

    clearMessage(
        "passwordFormMsg"
    );

    modal.classList.remove(
        "hidden"
    );

    modal.classList.add(
        "flex"
    );

    refreshIcons();
}


function closeSettings() {

    const modal =
        $("settingsModal");

    if (!modal) return;

    modal.classList.add(
        "hidden"
    );

    modal.classList.remove(
        "flex"
    );
}


/* =========================================================
   PROFILE
========================================================= */

async function handleProfileUpdate(
    event
) {

    event.preventDefault();

    const name =
        $("settingsName")
            .value
            .trim();

    const message =
        $("profileFormMsg");

    if (!name) {

        showFormMessage(
            message,
            "Name is required.",
            "error"
        );

        return;
    }


    try {

        const data =
            await apiRequest(
                "/api/auth/profile",
                {
                    method: "PUT",
                    body: JSON.stringify({
                        name
                    })
                }
            );

        currentUser =
            data.user;

        localStorage.setItem(
            "taskflow_user",
            JSON.stringify(
                currentUser
            )
        );

        updateUserInterface();

        updateGreeting();

        showFormMessage(
            message,
            "Profile updated successfully.",
            "success"
        );

        showToast(
            "Profile updated!",
            "success"
        );

    } catch (error) {

        showFormMessage(
            message,
            error.message,
            "error"
        );
    }
}


/* =========================================================
   PASSWORD
========================================================= */

async function handlePasswordChange(
    event
) {

    event.preventDefault();

    const currentPassword =
        $("currentPassword")
            .value;

    const newPassword =
        $("newPassword")
            .value;

    const confirmPassword =
        $("newPasswordConfirm")
            .value;

    const message =
        $("passwordFormMsg");


    if (
        !currentPassword ||
        !newPassword ||
        !confirmPassword
    ) {

        showFormMessage(
            message,
            "Please fill in all password fields.",
            "error"
        );

        return;
    }


    if (newPassword.length < 6) {

        showFormMessage(
            message,
            "New password must be at least 6 characters.",
            "error"
        );

        return;
    }


    if (
        newPassword !==
        confirmPassword
    ) {

        showFormMessage(
            message,
            "New passwords do not match.",
            "error"
        );

        return;
    }


    try {

        await apiRequest(
            "/api/auth/password",
            {
                method: "PUT",
                body: JSON.stringify({
                    currentPassword,
                    newPassword
                })
            }
        );

        $("passwordForm").reset();

        showFormMessage(
            message,
            "Password updated successfully.",
            "success"
        );

        showToast(
            "Password changed successfully!",
            "success"
        );

    } catch (error) {

        showFormMessage(
            message,
            error.message,
            "error"
        );
    }
}


/* =========================================================
   DELETE ACCOUNT
========================================================= */

async function deleteAccount() {

    if (!currentUser) return;

    const confirmed =
        confirm(
            "Are you sure you want to delete your account?\n\nThis cannot be undone."
        );

    if (!confirmed) return;


    try {

        await apiRequest(
            "/api/auth/account",
            {
                method: "DELETE"
            }
        );

        localStorage.removeItem(
            `taskflow_tasks_${currentUser.id}`
        );

        localStorage.removeItem(
            `taskflow_notifications_${currentUser.id}`
        );

        localStorage.removeItem(
            "taskflow_user"
        );

        removeToken();

        tasks = [];

        currentUser = null;

        closeSettings();

        showAuth();

        showToast(
            "Account deleted successfully.",
            "success"
        );

    } catch (error) {

        showToast(
            error.message,
            "error"
        );
    }
}


/* =========================================================
   LOGOUT
========================================================= */

async function logout() {

    try {

        if (getToken()) {

            await apiRequest(
                "/api/auth/logout",
                {
                    method: "POST"
                }
            );
        }

    } catch (error) {

        console.warn(
            "Logout API error:",
            error.message
        );

    } finally {

        removeToken();

        currentUser = null;

        tasks = [];

        closeSettings();

        closeNotificationPanel();

        showAuth();

        switchAuthTab(
            "login"
        );

        showToast(
            "You have been logged out.",
            "success"
        );
    }
}


/* =========================================================
   THEME
========================================================= */

function initializeTheme() {

    const savedTheme =
        localStorage.getItem(
            "taskflow_theme"
        );

    if (
        savedTheme ===
        "light"
    ) {

        document.documentElement
            .classList.add(
                "light-theme"
            );
    }

    updateThemeIcons();
}


function toggleTheme() {

    const html =
        document.documentElement;

    html.classList.toggle(
        "light-theme"
    );

    const isLight =
        html.classList.contains(
            "light-theme"
        );

    localStorage.setItem(
        "taskflow_theme",
        isLight
            ? "light"
            : "dark"
    );

    updateThemeIcons();
}


function updateThemeIcons() {

    const isLight =
        document.documentElement
            .classList.contains(
                "light-theme"
            );

    const icon =
        isLight
            ? "moon"
            : "sun";

    const buttons = [
        $("themeToggle"),
        $("settingsThemeToggle")
    ];

    buttons.forEach(
        button => {

            if (!button) return;

            button.innerHTML =
                `<i data-lucide="${icon}" class="w-5 h-5"></i>`;

            button.title =
                isLight
                    ? "Switch to dark mode"
                    : "Switch to light mode";
        }
    );

    refreshIcons();
}


/* =========================================================
   KEYBOARD SHORTCUTS
========================================================= */

function handleKeyboardShortcuts(
    event
) {

    if (
        (event.ctrlKey ||
            event.metaKey) &&
        event.key.toLowerCase() ===
            "k"
    ) {

        event.preventDefault();

        $("searchInput")?.focus();

        return;
    }


    if (event.key === "Escape") {

        if (
            $("taskModal") &&
            !$("taskModal")
                .classList
                .contains(
                    "hidden"
                )
        ) {

            closeTaskModal();
        }

        if (
            $("settingsModal") &&
            !$("settingsModal")
                .classList
                .contains(
                    "hidden"
                )
        ) {

            closeSettings();
        }

        closeNotificationPanel();
    }
}


/* =========================================================
   TOAST
========================================================= */

function showToast(
    message,
    type = "success"
) {

    const container =
        $("toastContainer");

    if (!container) return;

    const toast =
        document.createElement(
            "div"
        );

    const isError =
        type === "error";

    toast.className = `
        flex items-center gap-3
        px-4 py-3
        rounded-xl
        border
        shadow-2xl
        backdrop-blur-xl
        text-sm font-medium
        transition-all
        duration-300
        ${
            isError
                ? "bg-red-500/10 border-red-500/20 text-red-300"
                : "bg-emerald-500/10 border-emerald-500/20 text-emerald-300"
        }
    `;

    toast.innerHTML = `

        <i
            data-lucide="${
                isError
                    ? "alert-circle"
                    : "check-circle-2"
            }"
            class="w-5 h-5 shrink-0"
        ></i>

        <span>
            ${escapeHtml(
                message
            )}
        </span>
    `;

    container.appendChild(
        toast
    );

    refreshIcons();

    setTimeout(
        () => {

            toast.classList.add(
                "opacity-0",
                "translate-y-2"
            );

            setTimeout(
                () =>
                    toast.remove(),
                300
            );

        },
        3000
    );
}


/* =========================================================
   ERROR UI
========================================================= */

function showError(
    elementId,
    message
) {

    const element =
        $(elementId);

    if (!element) return;

    element.textContent =
        message;

    element.classList.remove(
        "hidden"
    );
}


function hideError(
    elementId
) {

    $(elementId)
        ?.classList
        .add(
            "hidden"
        );
}


/* =========================================================
   FORM MESSAGES
========================================================= */

function showFormMessage(
    element,
    message,
    type
) {

    if (!element) return;

    element.textContent =
        message;

    element.classList.remove(
        "hidden",
        "text-red-400",
        "text-emerald-400"
    );

    element.classList.add(
        type === "error"
            ? "text-red-400"
            : "text-emerald-400"
    );
}


function clearMessage(id) {

    const element =
        $(id);

    if (!element) return;

    element.textContent =
        "";

    element.classList.add(
        "hidden"
    );
}


/* =========================================================
   BUTTON LOADING
========================================================= */

function setButtonLoading(
    button,
    text
) {

    if (!button) return;

    button.disabled =
        true;

    button.dataset.originalText =
        button.innerHTML;

    button.innerHTML = `

        <span
            class="
                w-4 h-4
                border-2
                border-white/30
                border-t-white
                rounded-full
                animate-spin
            "
        ></span>

        <span>
            ${escapeHtml(text)}
        </span>
    `;
}


function resetButton(
    button,
    text,
    icon
) {

    if (!button) return;

    button.disabled =
        false;

    button.innerHTML = `

        <span>
            ${escapeHtml(text)}
        </span>

        <i
            data-lucide="${icon}"
            class="w-4 h-4"
        ></i>
    `;

    refreshIcons();
}


/* =========================================================
   DATE HELPERS
========================================================= */

function getDateString(
    date
) {

    const year =
        date.getFullYear();

    const month =
        String(
            date.getMonth() + 1
        ).padStart(
            2,
            "0"
        );

    const day =
        String(
            date.getDate()
        ).padStart(
            2,
            "0"
        );

    return `${year}-${month}-${day}`;
}


function formatDate(
    dateString
) {

    if (!dateString) {
        return "No due date";
    }

    const date =
        new Date(
            `${dateString}T00:00:00`
        );

    if (
        isNaN(
            date.getTime()
        )
    ) {

        return "Invalid date";
    }

    return date.toLocaleDateString(
        "en-US",
        {
            month: "short",
            day: "numeric",
            year: "numeric"
        }
    );
}


function formatRelativeTime(
    date
) {

    const now =
        new Date();

    const difference =
        now.getTime() -
        date.getTime();

    const seconds =
        Math.floor(
            difference / 1000
        );

    if (seconds < 60) {
        return "Just now";
    }

    const minutes =
        Math.floor(
            seconds / 60
        );

    if (minutes < 60) {
        return `${minutes}m ago`;
    }

    const hours =
        Math.floor(
            minutes / 60
        );

    if (hours < 24) {
        return `${hours}h ago`;
    }

    const days =
        Math.floor(
            hours / 24
        );

    return `${days}d ago`;
}


/* =========================================================
   STRING HELPERS
========================================================= */

function capitalize(
    value
) {

    if (!value) return "";

    return (
        value.charAt(0)
            .toUpperCase() +
        value.slice(1)
    );
}


function escapeHtml(
    value
) {

    if (
        value === null ||
        value === undefined
    ) {

        return "";
    }

    return String(value)
        .replaceAll(
            "&",
            "&amp;"
        )
        .replaceAll(
            "<",
            "&lt;"
        )
        .replaceAll(
            ">",
            "&gt;"
        )
        .replaceAll(
            '"',
            "&quot;"
        )
        .replaceAll(
            "'",
            "&#039;"
        );
}