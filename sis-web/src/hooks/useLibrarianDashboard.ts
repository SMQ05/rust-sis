import { useQuery } from '@tanstack/react-query';

// Hero Stats
export interface LibrarianHeroStats {
    checkoutsToday: number;
    checkinsToday: number;
    overdueCount: number;
    totalFines: number;
    holdsReady: number;
    digitalUsagePercent: number;
    circulationSparkline: number[];
}

// Circulation Item
export interface CirculationItem {
    id: string;
    patronName: string;
    patronType: 'Student' | 'Teacher' | 'Staff';
    itemTitle: string;
    itemType: 'Book' | 'E-book' | 'Audio' | 'DVD' | 'Magazine';
    action: 'Checkout' | 'Checkin' | 'Renewal';
    timestamp: string;
}

// Hold/Reservation
export interface HoldReservation {
    id: string;
    patronName: string;
    itemTitle: string;
    author: string;
    holdDate: string;
    status: 'Ready' | 'Pending' | 'Expired';
    position?: number;
}

// Overdue Item
export interface OverdueItem {
    id: string;
    patronName: string;
    patronType: 'Student' | 'Teacher' | 'Staff';
    itemTitle: string;
    dueDate: string;
    daysOverdue: number;
    fineAmount: number;
}

// Catalog Item
export interface CatalogItem {
    id: string;
    title: string;
    author: string;
    coverUrl?: string;
    availability: 'Available' | 'Checked Out' | 'On Hold';
    copiesTotal: number;
    copiesAvailable: number;
    genre: string;
}

// Inventory
export interface InventoryStatus {
    category: string;
    totalItems: number;
    checkedOut: number;
    shelfReadPercent: number;
    lowStock: boolean;
}

// Trending Item
export interface TrendingItem {
    title: string;
    author: string;
    checkouts: number;
    trend: 'up' | 'down' | 'stable';
}

// Reading Analytics
export interface GenreStat {
    genre: string;
    circulationCount: number;
    color: string;
}

// AI Insight
export interface LibraryInsight {
    type: 'trend' | 'alert' | 'opportunity';
    message: string;
}

// Digital Resource
export interface DigitalResource {
    name: string;
    accessCount: number;
    activeUsers: number;
    trend: number;
}

// Main Dashboard Data
export interface LibrarianDashboardData {
    hero: LibrarianHeroStats;
    recentCirculation: CirculationItem[];
    holdsQueue: HoldReservation[];
    overdueItems: OverdueItem[];
    catalogPreview: CatalogItem[];
    inventory: InventoryStatus[];
    trendingItems: TrendingItem[];
    genreStats: GenreStat[];
    aiInsights: LibraryInsight[];
    digitalResources: DigitalResource[];
}

const MOCK_LIBRARIAN_DASHBOARD: LibrarianDashboardData = {
    hero: {
        checkoutsToday: 142,
        checkinsToday: 98,
        overdueCount: 23,
        totalFines: 184.50,
        holdsReady: 8,
        digitalUsagePercent: 34,
        circulationSparkline: [120, 135, 128, 142, 138, 145, 142],
    },
    recentCirculation: [
        { id: 'C1', patronName: 'Emma Thompson', patronType: 'Student', itemTitle: 'The Great Gatsby', itemType: 'Book', action: 'Checkout', timestamp: '2 mins ago' },
        { id: 'C2', patronName: 'Mr. Davis', patronType: 'Teacher', itemTitle: 'Teaching Strategies 2024', itemType: 'Book', action: 'Renewal', timestamp: '5 mins ago' },
        { id: 'C3', patronName: 'Marcus Johnson', patronType: 'Student', itemTitle: 'Dune', itemType: 'Book', action: 'Checkin', timestamp: '8 mins ago' },
        { id: 'C4', patronName: 'Sarah Chen', patronType: 'Student', itemTitle: 'To Kill a Mockingbird', itemType: 'Audio', action: 'Checkout', timestamp: '12 mins ago' },
        { id: 'C5', patronName: 'Ms. Rodriguez', patronType: 'Teacher', itemTitle: 'National Geographic', itemType: 'Magazine', action: 'Checkout', timestamp: '15 mins ago' },
    ],
    holdsQueue: [
        { id: 'H1', patronName: 'Aisha Patel', itemTitle: 'The Hunger Games', author: 'Suzanne Collins', holdDate: 'Mar 1', status: 'Ready', position: 1 },
        { id: 'H2', patronName: 'Tyler Williams', itemTitle: '1984', author: 'George Orwell', holdDate: 'Mar 2', status: 'Ready', position: 1 },
        { id: 'H3', patronName: 'Emily Chen', itemTitle: 'Harry Potter', author: 'J.K. Rowling', holdDate: 'Feb 28', status: 'Pending', position: 3 },
        { id: 'H4', patronName: 'James Wilson', itemTitle: 'Percy Jackson', author: 'Rick Riordan', holdDate: 'Mar 3', status: 'Pending', position: 2 },
        { id: 'H5', patronName: 'Sophia Martinez', itemTitle: 'The Maze Runner', author: 'James Dashner', holdDate: 'Mar 4', status: 'Ready', position: 1 },
    ],
    overdueItems: [
        { id: 'O1', patronName: 'David Kim', patronType: 'Student', itemTitle: 'Calculus Made Easy', dueDate: 'Feb 20', daysOverdue: 14, fineAmount: 7.00 },
        { id: 'O2', patronName: 'Lisa Johnson', patronType: 'Teacher', itemTitle: 'Classroom Management', dueDate: 'Feb 25', daysOverdue: 9, fineAmount: 0.00 },
        { id: 'O3', patronName: 'Michael Brown', patronType: 'Student', itemTitle: 'Chemistry Essentials', dueDate: 'Feb 28', daysOverdue: 6, fineAmount: 3.00 },
        { id: 'O4', patronName: 'Jennifer Adams', patronType: 'Student', itemTitle: 'Pride and Prejudice', dueDate: 'Mar 1', daysOverdue: 4, fineAmount: 2.00 },
    ],
    catalogPreview: [
        { id: 'B1', title: 'The Midnight Library', author: 'Matt Haig', availability: 'Available', copiesTotal: 3, copiesAvailable: 1, genre: 'Fiction' },
        { id: 'B2', title: 'Atomic Habits', author: 'James Clear', availability: 'Checked Out', copiesTotal: 5, copiesAvailable: 0, genre: 'Self-Help' },
        { id: 'B3', title: 'Educated', author: 'Tara Westover', availability: 'Available', copiesTotal: 4, copiesAvailable: 2, genre: 'Memoir' },
        { id: 'B4', title: 'The Alchemist', author: 'Paulo Coelho', availability: 'On Hold', copiesTotal: 6, copiesAvailable: 0, genre: 'Fiction' },
    ],
    inventory: [
        { category: 'Fiction', totalItems: 1240, checkedOut: 487, shelfReadPercent: 92, lowStock: false },
        { category: 'Non-Fiction', totalItems: 856, checkedOut: 234, shelfReadPercent: 88, lowStock: false },
        { category: 'Science', totalItems: 423, checkedOut: 156, shelfReadPercent: 85, lowStock: true },
        { category: 'History', totalItems: 312, checkedOut: 89, shelfReadPercent: 90, lowStock: false },
        { category: 'Biography', totalItems: 198, checkedOut: 67, shelfReadPercent: 94, lowStock: false },
    ],
    trendingItems: [
        { title: 'Fourth Wing', author: 'Rebecca Yarros', checkouts: 45, trend: 'up' },
        { title: 'Iron Flame', author: 'Rebecca Yarros', checkouts: 42, trend: 'up' },
        { title: 'The Silent Patient', author: 'Alex Michaelides', checkouts: 38, trend: 'stable' },
        { title: 'It Ends With Us', author: 'Colleen Hoover', checkouts: 36, trend: 'down' },
    ],
    genreStats: [
        { genre: 'Fiction', circulationCount: 487, color: '#f59e0b' },
        { genre: 'Mystery', circulationCount: 324, color: '#6366f1' },
        { genre: 'Sci-Fi', circulationCount: 298, color: '#8b5cf6' },
        { genre: 'Romance', circulationCount: 256, color: '#ec4899' },
        { genre: 'Non-Fiction', circulationCount: 234, color: '#10b981' },
        { genre: 'Biography', circulationCount: 189, color: '#06b6d4' },
    ],
    aiInsights: [
        { type: 'trend', message: 'Science fiction demand up 22% this month. Consider expanding collection.' },
        { type: 'alert', message: 'Biography section has 12 items overdue for shelf-reading.' },
        { type: 'opportunity', message: 'E-book usage peaks on weekends. Promote digital library access.' },
    ],
    digitalResources: [
        { name: 'OverDrive', accessCount: 1247, activeUsers: 423, trend: 15 },
        { name: 'JSTOR', accessCount: 892, activeUsers: 156, trend: 8 },
        { name: 'ProQuest', accessCount: 654, activeUsers: 98, trend: -3 },
        { name: 'Audible', accessCount: 534, activeUsers: 187, trend: 22 },
    ],
};

export function useLibrarianDashboardOverview() {
    return useQuery<LibrarianDashboardData, Error>({
        queryKey: ['librarian-dashboard-overview'],
        queryFn: async () => {
            return new Promise<LibrarianDashboardData>((resolve) => {
                setTimeout(() => resolve(MOCK_LIBRARIAN_DASHBOARD), 600);
            });
        },
        staleTime: 5 * 60 * 1000,
    });
}
