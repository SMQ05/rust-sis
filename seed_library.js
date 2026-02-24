const fs = require('fs');

async function seed() {
    try {
        console.log("Logging in as admin...");
        const loginRes = await fetch("http://localhost:8080/api/v1/auth/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: "admin@demo.school", password: "Demo123!" })
        });

        if (!loginRes.ok) throw new Error("Login failed: " + await loginRes.text());
        const { token } = await loginRes.json();
        console.log("Got token.");

        const books = [
            {
                title: "The Pragmatic Programmer",
                authors: JSON.stringify(["Dave Thomas", "Andy Hunt"]),
                item_type: "book",
                initial_copies: 3,
                school_id: 1
            },
            {
                title: "Clean Code",
                authors: JSON.stringify(["Robert C. Martin"]),
                item_type: "book",
                initial_copies: 2,
                school_id: 1
            }
        ];

        for (const book of books) {
            console.log("Seeding book:", book.title);
            const res = await fetch("http://localhost:8080/api/v1/library/catalog", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                },
                body: JSON.stringify(book)
            });
            if (!res.ok) {
                console.error("Failed to seed book", await res.text());
            } else {
                console.log("Successfully seeded book with ID:", (await res.json()).id);
            }
        }

    } catch (err) {
        console.error("Error seeding library data:", err);
    }
}

seed();
