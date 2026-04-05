const fs = require('fs');
const path = require('path');

function findLinks(dir, links = new Set()) {
    const files = fs.readdirSync(dir);
    for (const file of files) {
        const fullPath = path.join(dir, file);
        const stat = fs.statSync(fullPath);
        if (stat.isDirectory()) {
            findLinks(fullPath, links);
        } else if (fullPath.endsWith('.tsx') || fullPath.endsWith('.ts')) {
            const content = fs.readFileSync(fullPath, 'utf8');
            const regex = /href=[\"'](\/[a-zA-Z0-9\-\/]+)[\"']/g;
            let match;
            while ((match = regex.exec(content)) !== null) {
                links.add(match[1]);
            }
        }
    }
    return Array.from(links);
}

const allLinks = findLinks('./src/app');
const filtered = allLinks.filter(l => !l.includes('login') && !l.includes('auth') && l !== '/');

// Create a generic placeholder page for each link that doesn't exist
const genericPage = (title) => `"use client";

import { Construction } from "lucide-react";
import { useRouter } from "next/navigation";

export default function PlaceholderPage() {
  const router = useRouter();
  
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-6">
      <div className="p-4 bg-indigo-50 text-indigo-600 rounded-full">
        <Construction className="w-16 h-16" />
      </div>
      <h1 className="text-3xl font-bold text-gray-900">${title}</h1>
      <p className="text-lg text-gray-500 text-center max-w-md">
        This module is currently under construction. Please check back later!
      </p>
      <button 
        onClick={() => router.back()}
        className="px-6 py-2 bg-indigo-600 text-white font-medium rounded-lg hover:bg-indigo-700 transition-colors"
      >
        Go Back
      </button>
    </div>
  );
}`;

let createdCount = 0;

filtered.forEach(link => {
    const routePath = path.join('./src/app', link);
    const pagePath = path.join(routePath, 'page.tsx');

    if (!fs.existsSync(routePath)) {
        fs.mkdirSync(routePath, { recursive: true });
    }

    if (!fs.existsSync(pagePath)) {
        // Generate a readable title from the path
        const parts = link.split('/').filter(Boolean);
        const title = parts.map(p => p.charAt(0).toUpperCase() + p.slice(1).replace(/-/g, ' ')).join(' - ');

        fs.writeFileSync(pagePath, genericPage(title));
        console.log(`Created placeholder for: ${link}`);
        createdCount++;
    }
});

console.log(`Successfully created ${createdCount} placeholder pages.`);
