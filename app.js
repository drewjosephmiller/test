import express from "express";
import path from "path";
import crypto from "crypto";
import fs from "fs";
import { sendRegistrationEmail } from "./email.js"; 
import "dotenv/config"; 

// -------------------- SERVER SETUP --------------------

const app = express();
const PORT = process.env.PORT || 3000;

const publicFolderPath = path.join(import.meta.dirname, "../frontend/public");
const usersFilePath = path.join(import.meta.dirname, "users.json");

// -------------------- MIDDLEWARE --------------------

app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(express.static(publicFolderPath));

// Create users.json if it doesn't exist
if (!fs.existsSync(usersFilePath)) {
    fs.writeFileSync(usersFilePath, "[]");
}

// -------------------- FILE HANDLING --------------------

function readUsers() {
    const data = fs.readFileSync(usersFilePath, "utf-8");
    return JSON.parse(data);
}

function saveUsers(users) {
    fs.writeFileSync(usersFilePath, JSON.stringify(users, null, 4));
}

// -------------------- PASSWORD HASHING --------------------

function generateSalt(length) {
    return crypto.randomBytes(length).toString("hex");
}

function hashPassword(password, salt) {
    return crypto.pbkdf2Sync(password, salt, 10, 64, "sha512").toString("hex");
}

// -------------------- AUTHENTICATION --------------------

function checkCredentials(email, password) {
    const users = readUsers();

    const user = users.find(x => x.email === email);

    if (!user) {
        return null;
    }

    const hashedPassword = hashPassword(password, user.salt);

    const storedHash = Buffer.from(user.hashedPassword, "hex");
    const submittedHash = Buffer.from(hashedPassword, "hex");

    if (storedHash.length !== submittedHash.length ||
        !crypto.timingSafeEqual(storedHash, submittedHash)) {
        return null;
    }

    return user;
}

// -------------------- REGISTRATION --------------------

app.post("/register", async (req, res) => {
    const { email, password, role } = req.body;

    // Check that all fields are provided
    if (!email || !password || !role) {
        return res.status(400).json({
            message: "Please enter your email, password, and role"
        });
    }

    const users = readUsers();

    // Check if email already exists
    const existingUser = users.find(x => x.email === email);

    if (existingUser) {
        return res.status(409).json({
            message: "Email already exists"
        });
    }

    const salt = generateSalt(16);
    const hashedPassword = hashPassword(password, salt);

    const newUser = {
        email: email,
        salt: salt,
        hashedPassword: hashedPassword,
        role: role
    };

    users.push(newUser);
    saveUsers(users);

    try {
        await sendRegistrationEmail(email, role);
    } catch (error) {
        console.error("Registration notification failed:", error);

        return res.status(201).send(
            "Account created. The registration notification could not be sent."
        );
    }

    res.status(201).json({
        message: "Registration successful"
    });
});

// -------------------- LOGIN --------------------

app.post("/login", (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).send("Please enter your email and password");
    }

    const user = checkCredentials(email, password);

    if (!user) {
        return res.status(401).send("Invalid email or password");
    }

    // Send the appropriate page based on the user's role
    if (user.role === "user") {
        return res.sendFile(path.join(publicFolderPath, "dashboard.html"));
    }

    if (user.role === "admin") {
        return res.sendFile(path.join(publicFolderPath, "admin.html"));
    }

    res.status(403).send("Unauthorized access");
});

// -------------------- START SERVER --------------------

app.listen(PORT, () => {
    console.log(`Server is running on localhost:${PORT}`);
});
