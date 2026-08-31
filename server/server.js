const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const fs = require("fs");
const path = require("path");

const app = express();

const PORT = 3000;
const JWT_SECRET = "taskflow_super_secret_change_this";

const USERS_FILE = path.join(__dirname, "users.json");
const TASKS_FILE = path.join(__dirname, "tasks.json");
const NOTIFICATIONS_FILE = path.join(__dirname, "notifications.json");

app.use(cors());
app.use(express.json());


// ==========================================
// FILE HELPERS
// ==========================================

function getUsers() {
    if (!fs.existsSync(USERS_FILE)) {
        fs.writeFileSync(USERS_FILE, "[]");
    }

    try {
        return JSON.parse(
            fs.readFileSync(USERS_FILE, "utf8")
        );
    } catch (error) {
        console.error("Users file error:", error);
        return [];
    }
}


function saveUsers(users) {
    fs.writeFileSync(
        USERS_FILE,
        JSON.stringify(users, null, 2)
    );
}


function getTasks() {
    if (!fs.existsSync(TASKS_FILE)) {
        fs.writeFileSync(TASKS_FILE, "[]");
    }

    try {
        return JSON.parse(
            fs.readFileSync(TASKS_FILE, "utf8")
        );
    } catch (error) {
        console.error("Tasks file error:", error);
        return [];
    }
}


function saveTasks(tasks) {
    fs.writeFileSync(
        TASKS_FILE,
        JSON.stringify(tasks, null, 2)
    );
}


function getNotifications() {
    if (!fs.existsSync(NOTIFICATIONS_FILE)) {
        fs.writeFileSync(NOTIFICATIONS_FILE, "[]");
    }

    try {
        return JSON.parse(
            fs.readFileSync(NOTIFICATIONS_FILE, "utf8")
        );
    } catch (error) {
        console.error("Notifications file error:", error);
        return [];
    }
}


function saveNotifications(notifications) {
    fs.writeFileSync(
        NOTIFICATIONS_FILE,
        JSON.stringify(notifications, null, 2)
    );
}


// ==========================================
// CREATE NOTIFICATION HELPER
// ==========================================

function createNotification({
    userId,
    title,
    message,
    type = "info",
    taskId = null
}) {

    const notifications = getNotifications();

    const notification = {
        id: Date.now().toString() + Math.random().toString(36).slice(2, 8),

        userId,

        title,

        message,

        type,

        taskId,

        read: false,

        createdAt: new Date().toISOString()
    };

    notifications.unshift(notification);

    saveNotifications(notifications);

    return notification;
}


// ==========================================
// TEST ROUTE
// ==========================================

app.get("/", (req, res) => {

    res.json({
        success: true,
        message: "TaskFlow API is running 🚀"
    });

});


// ==========================================
// SIGN UP
// ==========================================

app.post("/api/auth/signup", async (req, res) => {

    try {

        const {
            name,
            email,
            password
        } = req.body;

        if (!name || !email || !password) {

            return res.status(400).json({
                success: false,
                message: "Please fill in all fields."
            });

        }

        if (password.length < 6) {

            return res.status(400).json({
                success: false,
                message: "Password must be at least 6 characters."
            });

        }

        const users = getUsers();

        const normalizedEmail =
            email.trim().toLowerCase();

        const existingUser = users.find(
            user => user.email === normalizedEmail
        );

        if (existingUser) {

            return res.status(409).json({
                success: false,
                message: "An account with this email already exists."
            });

        }

        const hashedPassword =
            await bcrypt.hash(password, 10);

        const newUser = {

            id: Date.now().toString(),

            name: name.trim(),

            email: normalizedEmail,

            password: hashedPassword,

            createdAt: new Date().toISOString()

        };

        users.push(newUser);

        saveUsers(users);

        const token = jwt.sign(
            {
                id: newUser.id,
                email: newUser.email
            },
            JWT_SECRET,
            {
                expiresIn: "7d"
            }
        );


        // Welcome notification
        createNotification({
            userId: newUser.id,
            title: "Welcome to TaskFlow 🎉",
            message: "Your workspace is ready. Start creating tasks and stay productive!",
            type: "success"
        });


        res.status(201).json({

            success: true,

            message: "Account created successfully!",

            token,

            user: {
                id: newUser.id,
                name: newUser.name,
                email: newUser.email
            }

        });

    } catch (error) {

        console.error("Signup error:", error);

        res.status(500).json({
            success: false,
            message: "Something went wrong."
        });

    }

});


// ==========================================
// LOGIN
// ==========================================

app.post("/api/auth/login", async (req, res) => {

    try {

        const {
            email,
            password
        } = req.body;

        if (!email || !password) {

            return res.status(400).json({
                success: false,
                message: "Email and password are required."
            });

        }

        const users = getUsers();

        const normalizedEmail =
            email.trim().toLowerCase();

        const user = users.find(
            user => user.email === normalizedEmail
        );

        if (!user) {

            return res.status(401).json({
                success: false,
                message: "Invalid email or password."
            });

        }

        const passwordMatch =
            await bcrypt.compare(
                password,
                user.password
            );

        if (!passwordMatch) {

            return res.status(401).json({
                success: false,
                message: "Invalid email or password."
            });

        }

        const token = jwt.sign(
            {
                id: user.id,
                email: user.email
            },
            JWT_SECRET,
            {
                expiresIn: "7d"
            }
        );


        res.json({

            success: true,

            message: "Login successful!",

            token,

            user: {
                id: user.id,
                name: user.name,
                email: user.email
            }

        });

    } catch (error) {

        console.error("Login error:", error);

        res.status(500).json({
            success: false,
            message: "Something went wrong."
        });

    }

});


// ==========================================
// AUTH MIDDLEWARE
// ==========================================

function authenticateToken(req, res, next) {

    const authHeader =
        req.headers.authorization;

    if (!authHeader) {

        return res.status(401).json({
            success: false,
            message: "Authentication required."
        });

    }

    const parts =
        authHeader.split(" ");

    if (
        parts.length !== 2 ||
        parts[0] !== "Bearer"
    ) {

        return res.status(401).json({
            success: false,
            message: "Invalid authentication format."
        });

    }

    const token = parts[1];

    try {

        const decoded =
            jwt.verify(
                token,
                JWT_SECRET
            );

        req.user = decoded;

        next();

    } catch (error) {

        return res.status(403).json({
            success: false,
            message: "Invalid or expired token."
        });

    }

}


// ==========================================
// CURRENT USER
// ==========================================

app.get(
    "/api/auth/me",
    authenticateToken,
    (req, res) => {

        const users = getUsers();

        const user = users.find(
            user => user.id === req.user.id
        );

        if (!user) {

            return res.status(404).json({
                success: false,
                message: "User not found."
            });

        }

        res.json({

            success: true,

            user: {
                id: user.id,
                name: user.name,
                email: user.email
            }

        });

    }
);


// ==========================================
// UPDATE PROFILE
// ==========================================

app.put(
    "/api/auth/profile",
    authenticateToken,
    (req, res) => {

        const {
            name
        } = req.body;

        if (!name || !name.trim()) {

            return res.status(400).json({
                success: false,
                message: "Name is required."
            });

        }

        const users = getUsers();

        const userIndex =
            users.findIndex(
                user =>
                    user.id === req.user.id
            );

        if (userIndex === -1) {

            return res.status(404).json({
                success: false,
                message: "User not found."
            });

        }

        users[userIndex].name =
            name.trim();

        saveUsers(users);


        createNotification({
            userId: req.user.id,
            title: "Profile updated",
            message: "Your profile information was successfully updated.",
            type: "success"
        });


        res.json({

            success: true,

            message:
                "Profile updated successfully.",

            user: {
                id: users[userIndex].id,
                name: users[userIndex].name,
                email: users[userIndex].email
            }

        });

    }
);


// ==========================================
// CHANGE PASSWORD
// ==========================================

app.put(
    "/api/auth/password",
    authenticateToken,
    async (req, res) => {

        try {

            const {
                currentPassword,
                newPassword
            } = req.body;

            if (
                !currentPassword ||
                !newPassword
            ) {

                return res.status(400).json({
                    success: false,
                    message:
                        "All password fields are required."
                });

            }

            if (newPassword.length < 6) {

                return res.status(400).json({
                    success: false,
                    message:
                        "New password must be at least 6 characters."
                });

            }

            const users = getUsers();

            const userIndex =
                users.findIndex(
                    user =>
                        user.id === req.user.id
                );

            if (userIndex === -1) {

                return res.status(404).json({
                    success: false,
                    message: "User not found."
                });

            }

            const user =
                users[userIndex];

            const passwordMatch =
                await bcrypt.compare(
                    currentPassword,
                    user.password
                );

            if (!passwordMatch) {

                return res.status(401).json({
                    success: false,
                    message:
                        "Current password is incorrect."
                });

            }

            users[userIndex].password =
                await bcrypt.hash(
                    newPassword,
                    10
                );

            saveUsers(users);


            createNotification({
                userId: req.user.id,
                title: "Password changed",
                message:
                    "Your TaskFlow password was successfully changed.",
                type: "security"
            });


            res.json({

                success: true,

                message:
                    "Password updated successfully."

            });

        } catch (error) {

            console.error(
                "Password update error:",
                error
            );

            res.status(500).json({
                success: false,
                message:
                    "Something went wrong."
            });

        }

    }
);


// ==========================================
// DELETE ACCOUNT
// ==========================================

app.delete(
    "/api/auth/account",
    authenticateToken,
    async (req, res) => {

        try {

            const users = getUsers();

            const userExists =
                users.some(
                    user =>
                        user.id === req.user.id
                );

            if (!userExists) {

                return res.status(404).json({
                    success: false,
                    message: "User not found."
                });

            }

            const updatedUsers =
                users.filter(
                    user =>
                        user.id !== req.user.id
                );

            saveUsers(updatedUsers);


            // Delete user's tasks
            const tasks = getTasks();

            const updatedTasks =
                tasks.filter(
                    task =>
                        task.userId !== req.user.id
                );

            saveTasks(updatedTasks);


            // Delete user's notifications
            const notifications =
                getNotifications();

            const updatedNotifications =
                notifications.filter(
                    notification =>
                        notification.userId !== req.user.id
                );

            saveNotifications(
                updatedNotifications
            );


            res.json({

                success: true,

                message:
                    "Account deleted successfully."

            });

        } catch (error) {

            console.error(
                "Delete account error:",
                error
            );

            res.status(500).json({
                success: false,
                message:
                    "Something went wrong."
            });

        }

    }
);


// ==========================================
// GET TASKS
// ==========================================

app.get(
    "/api/tasks",
    authenticateToken,
    (req, res) => {

        try {

            const tasks = getTasks();

            const userTasks =
                tasks.filter(
                    task =>
                        task.userId === req.user.id
                );

            res.json({

                success: true,

                tasks: userTasks

            });

        } catch (error) {

            console.error(
                "Get tasks error:",
                error
            );

            res.status(500).json({
                success: false,
                message:
                    "Could not load tasks."
            });

        }

    }
);


// ==========================================
// CREATE TASK
// ==========================================

app.post(
    "/api/tasks",
    authenticateToken,
    (req, res) => {

        try {

            const {
                title,
                description,
                priority,
                dueDate,
                category
            } = req.body;

            if (
                !title ||
                !title.trim()
            ) {

                return res.status(400).json({
                    success: false,
                    message:
                        "Task title is required."
                });

            }

            const tasks = getTasks();

            const now =
                new Date().toISOString();

            const newTask = {

                id:
                    Date.now().toString(),

                userId:
                    req.user.id,

                title:
                    title.trim(),

                description:
                    description
                        ? description.trim()
                        : "",

                priority:
                    priority || "medium",

                dueDate:
                    dueDate || "",

                category:
                    category || "work",

                completed:
                    false,

                createdAt:
                    now,

                updatedAt:
                    now

            };

            tasks.push(newTask);

            saveTasks(tasks);


            // Notification
            createNotification({

                userId:
                    req.user.id,

                title:
                    "Task created",

                message:
                    `"${newTask.title}" was added to your task list.`,

                type:
                    "task",

                taskId:
                    newTask.id

            });


            res.status(201).json({

                success: true,

                message:
                    "Task created successfully.",

                task:
                    newTask

            });

        } catch (error) {

            console.error(
                "Create task error:",
                error
            );

            res.status(500).json({
                success: false,
                message:
                    "Could not create task."
            });

        }

    }
);


// ==========================================
// UPDATE TASK
// ==========================================

app.put(
    "/api/tasks/:id",
    authenticateToken,
    (req, res) => {

        try {

            const tasks = getTasks();

            const taskIndex =
                tasks.findIndex(
                    task =>
                        task.id === req.params.id &&
                        task.userId === req.user.id
                );

            if (taskIndex === -1) {

                return res.status(404).json({
                    success: false,
                    message:
                        "Task not found."
                });

            }

            const task =
                tasks[taskIndex];

            const wasCompleted =
                task.completed;


            if (req.body.title !== undefined) {

                if (
                    !req.body.title ||
                    !req.body.title.trim()
                ) {

                    return res.status(400).json({
                        success: false,
                        message:
                            "Task title cannot be empty."
                    });

                }

                task.title =
                    req.body.title.trim();

            }


            if (
                req.body.description !== undefined
            ) {

                task.description =
                    req.body.description
                        ? req.body.description.trim()
                        : "";

            }


            if (
                req.body.priority !== undefined
            ) {

                task.priority =
                    req.body.priority;

            }


            if (
                req.body.dueDate !== undefined
            ) {

                task.dueDate =
                    req.body.dueDate;

            }


            if (
                req.body.category !== undefined
            ) {

                task.category =
                    req.body.category;

            }


            if (
                req.body.completed !== undefined
            ) {

                task.completed =
                    Boolean(
                        req.body.completed
                    );

            }


            task.updatedAt =
                new Date().toISOString();

            saveTasks(tasks);


            // Completion notification
            if (
                task.completed &&
                !wasCompleted
            ) {

                createNotification({

                    userId:
                        req.user.id,

                    title:
                        "Task completed 🎉",

                    message:
                        `Great job! "${task.title}" has been completed.`,

                    type:
                        "success",

                    taskId:
                        task.id

                });

            }


            // Reopened notification
            if (
                !task.completed &&
                wasCompleted
            ) {

                createNotification({

                    userId:
                        req.user.id,

                    title:
                        "Task reopened",

                    message:
                        `"${task.title}" was moved back to your active tasks.`,

                    type:
                        "task",

                    taskId:
                        task.id

                });

            }


            res.json({

                success: true,

                message:
                    "Task updated successfully.",

                task

            });

        } catch (error) {

            console.error(
                "Update task error:",
                error
            );

            res.status(500).json({
                success: false,
                message:
                    "Could not update task."
            });

        }

    }
);


// ==========================================
// DELETE TASK
// ==========================================

app.delete(
    "/api/tasks/:id",
    authenticateToken,
    (req, res) => {

        try {

            const tasks = getTasks();

            const task =
                tasks.find(
                    task =>
                        task.id === req.params.id &&
                        task.userId === req.user.id
                );

            if (!task) {

                return res.status(404).json({
                    success: false,
                    message:
                        "Task not found."
                });

            }

            const updatedTasks =
                tasks.filter(
                    task =>
                        !(
                            task.id === req.params.id &&
                            task.userId === req.user.id
                        )
                );

            saveTasks(updatedTasks);


            createNotification({

                userId:
                    req.user.id,

                title:
                    "Task deleted",

                message:
                    `"${task.title}" was removed from your task list.`,

                type:
                    "warning",

                taskId:
                    task.id

            });


            res.json({

                success: true,

                message:
                    "Task deleted successfully."

            });

        } catch (error) {

            console.error(
                "Delete task error:",
                error
            );

            res.status(500).json({
                success: false,
                message:
                    "Could not delete task."
            });

        }

    }
);


// ==========================================
// NOTIFICATIONS
// ==========================================


// GET ALL NOTIFICATIONS
app.get(
    "/api/notifications",
    authenticateToken,
    (req, res) => {

        try {

            const notifications =
                getNotifications();

            const userNotifications =
                notifications
                    .filter(
                        notification =>
                            notification.userId ===
                            req.user.id
                    )
                    .sort(
                        (a, b) =>
                            new Date(b.createdAt) -
                            new Date(a.createdAt)
                    );


            const unreadCount =
                userNotifications.filter(
                    notification =>
                        !notification.read
                ).length;


            res.json({

                success: true,

                notifications:
                    userNotifications,

                unreadCount

            });

        } catch (error) {

            console.error(
                "Get notifications error:",
                error
            );

            res.status(500).json({

                success: false,

                message:
                    "Could not load notifications."

            });

        }

    }
);


// ==========================================
// GET UNREAD COUNT
// ==========================================

app.get(
    "/api/notifications/unread-count",
    authenticateToken,
    (req, res) => {

        try {

            const notifications =
                getNotifications();

            const unreadCount =
                notifications.filter(
                    notification =>
                        notification.userId ===
                            req.user.id &&
                        !notification.read
                ).length;


            res.json({

                success: true,

                unreadCount

            });

        } catch (error) {

            console.error(
                "Unread count error:",
                error
            );

            res.status(500).json({

                success: false,

                message:
                    "Could not load notification count."

            });

        }

    }
);


// ==========================================
// MARK ONE NOTIFICATION AS READ
// ==========================================

app.put(
    "/api/notifications/:id/read",
    authenticateToken,
    (req, res) => {

        try {

            const notifications =
                getNotifications();

            const notificationIndex =
                notifications.findIndex(
                    notification =>
                        notification.id ===
                            req.params.id &&
                        notification.userId ===
                            req.user.id
                );


            if (notificationIndex === -1) {

                return res.status(404).json({

                    success: false,

                    message:
                        "Notification not found."

                });

            }


            notifications[notificationIndex].read =
                true;


            saveNotifications(
                notifications
            );


            res.json({

                success: true,

                message:
                    "Notification marked as read.",

                notification:
                    notifications[
                        notificationIndex
                    ]

            });

        } catch (error) {

            console.error(
                "Mark notification error:",
                error
            );

            res.status(500).json({

                success: false,

                message:
                    "Could not update notification."

            });

        }

    }
);


// ==========================================
// MARK ALL NOTIFICATIONS AS READ
// ==========================================

app.put(
    "/api/notifications/read-all",
    authenticateToken,
    (req, res) => {

        try {

            const notifications =
                getNotifications();


            let changed = false;


            notifications.forEach(
                notification => {

                    if (
                        notification.userId ===
                            req.user.id &&
                        !notification.read
                    ) {

                        notification.read =
                            true;

                        changed = true;

                    }

                }
            );


            if (changed) {

                saveNotifications(
                    notifications
                );

            }


            res.json({

                success: true,

                message:
                    "All notifications marked as read."

            });

        } catch (error) {

            console.error(
                "Mark all notifications error:",
                error
            );

            res.status(500).json({

                success: false,

                message:
                    "Could not update notifications."

            });

        }

    }
);


// ==========================================
// DELETE ONE NOTIFICATION
// ==========================================

app.delete(
    "/api/notifications/:id",
    authenticateToken,
    (req, res) => {

        try {

            const notifications =
                getNotifications();


            const notification =
                notifications.find(
                    notification =>
                        notification.id ===
                            req.params.id &&
                        notification.userId ===
                            req.user.id
                );


            if (!notification) {

                return res.status(404).json({

                    success: false,

                    message:
                        "Notification not found."

                });

            }


            const updatedNotifications =
                notifications.filter(
                    notification =>
                        !(
                            notification.id ===
                                req.params.id &&
                            notification.userId ===
                                req.user.id
                        )
                );


            saveNotifications(
                updatedNotifications
            );


            res.json({

                success: true,

                message:
                    "Notification deleted."

            });

        } catch (error) {

            console.error(
                "Delete notification error:",
                error
            );

            res.status(500).json({

                success: false,

                message:
                    "Could not delete notification."

            });

        }

    }
);


// ==========================================
// CLEAR ALL NOTIFICATIONS
// ==========================================

app.delete(
    "/api/notifications",
    authenticateToken,
    (req, res) => {

        try {

            const notifications =
                getNotifications();


            const updatedNotifications =
                notifications.filter(
                    notification =>
                        notification.userId !==
                        req.user.id
                );


            saveNotifications(
                updatedNotifications
            );


            res.json({

                success: true,

                message:
                    "All notifications cleared."

            });

        } catch (error) {

            console.error(
                "Clear notifications error:",
                error
            );

            res.status(500).json({

                success: false,

                message:
                    "Could not clear notifications."

            });

        }

    }
);


// ==========================================
// LOGOUT
// ==========================================

app.post(
    "/api/auth/logout",
    (req, res) => {

        res.json({

            success: true,

            message:
                "Logged out successfully."

        });

    }
);


// ==========================================
// 404 API HANDLER
// ==========================================

app.use(
    "/api",
    (req, res) => {

        res.status(404).json({

            success: false,

            message:
                "API endpoint not found."

        });

    }
);


// ==========================================
// GLOBAL ERROR HANDLER
// ==========================================

app.use(
    (error, req, res, next) => {

        console.error(
            "Server error:",
            error
        );

        res.status(500).json({

            success: false,

            message:
                "Internal server error."

        });

    }
);


// ==========================================
// START SERVER
// ==========================================

app.listen(
    PORT,
    () => {

        console.log(`

╔════════════════════════════════════╗
║          TASKFLOW API 🚀           ║
║                                    ║
║  Server: http://localhost:${PORT}  ║
║                                    ║
║  Authentication      ✓             ║
║  Tasks               ✓             ║
║  Profiles            ✓             ║
║  Password Security   ✓             ║
║  Notifications       ✓             ║
║                                    ║
╚════════════════════════════════════╝

        `);

    }
);