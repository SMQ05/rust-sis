import React, { useState } from 'react';
import {
    Box,
    TextField,
    Button,
    Grid,
    Card,
    CardContent,
    CardMedia,
    Typography,
    Chip,
    Select,
    MenuItem,
    FormControl,
    InputLabel,
    Pagination,
    Skeleton,
    IconButton,
    Tooltip,
    InputAdornment,
} from '@mui/material';
import {
    Search as SearchIcon,
    FilterList as FilterIcon,
    QrCodeScanner as ScannerIcon,
    BookmarkBorder as HoldIcon,
    CheckCircle as AvailableIcon,
    Cancel as UnavailableIcon,
} from '@mui/icons-material';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';

interface LibraryItem {
    id: string;
    title: string;
    subtitle?: string;
    authors: string[];
    publisher?: string;
    publication_year?: number;
    isbn?: string;
    item_type: string;
    cover_image_url?: string;
    subjects: string[];
    available_copies: number;
    total_copies: number;
    call_number: string;
    description?: string;
}

interface CatalogSearchProps {
    onItemSelect?: (item: LibraryItem) => void;
    showHoldButton?: boolean;
}

const ITEM_TYPES = [
    { value: '', label: 'All Types' },
    { value: 'book', label: 'Books' },
    { value: 'ebook', label: 'E-Books' },
    { value: 'audiobook', label: 'Audiobooks' },
    { value: 'dvd', label: 'DVDs' },
    { value: 'journal', label: 'Journals' },
    { value: 'equipment', label: 'Equipment' },
];

export const CatalogSearch: React.FC<CatalogSearchProps> = ({
    onItemSelect,
    showHoldButton = true,
}) => {
    const navigate = useNavigate();
    const [searchQuery, setSearchQuery] = useState('');
    const [filters, setFilters] = useState({
        type: '',
        available: false,
    });
    const [page, setPage] = useState(1);
    const [showFilters, setShowFilters] = useState(false);

    const pageSize = 12;

    const { data, isLoading, refetch } = useQuery({
        queryKey: ['catalog', searchQuery, filters, page],
        queryFn: async () => {
            const params = new URLSearchParams({
                q: searchQuery,
                page: page.toString(),
                page_size: pageSize.toString(),
                ...(filters.type && { type: filters.type }),
                ...(filters.available && { available: 'true' }),
            });
            const response = await fetch(`/api/library/catalog?${params}`);
            if (!response.ok) throw new Error('Failed to fetch catalog');
            return response.json();
        },
        enabled: searchQuery.length > 2 || filters.type !== '' || filters.available,
    });

    const handleSearch = () => {
        setPage(1);
        refetch();
    };

    const handleBarcodeScan = () => {
        // Open barcode scanner modal
        const scannedBarcode = prompt('Enter or scan barcode:');
        if (scannedBarcode) {
            navigate(`/library/catalog/barcode/${scannedBarcode}`);
        }
    };

    const getAvailabilityStatus = (item: LibraryItem) => {
        if (item.available_copies > 0) {
            return {
                icon: <AvailableIcon color="success" />,
                text: `${item.available_copies} of ${item.total_copies} available`,
                color: 'success' as const,
            };
        }
        return {
            icon: <UnavailableIcon color="error" />,
            text: 'Currently unavailable',
            color: 'error' as const,
        };
    };

    const getTypeLabel = (type: string) => {
        const found = ITEM_TYPES.find(t => t.value === type);
        return found?.label || type;
    };

    return (
        <Box sx={{ p: 2 }}>
            {/* Search Bar */}
            <Box sx={{ mb: 3, display: 'flex', gap: 2 }}>
                <TextField
                    fullWidth
                    variant="outlined"
                    placeholder="Search by title, author, ISBN, or subject..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                    InputProps={{
                        startAdornment: (
                            <InputAdornment position="start">
                                <SearchIcon />
                            </InputAdornment>
                        ),
                    }}
                />
                <Button
                    variant="contained"
                    onClick={handleSearch}
                    startIcon={<SearchIcon />}
                >
                    Search
                </Button>
                <Tooltip title="Scan Barcode">
                    <IconButton onClick={handleBarcodeScan} color="primary">
                        <ScannerIcon />
                    </IconButton>
                </Tooltip>
                <Tooltip title="Filters">
                    <IconButton
                        onClick={() => setShowFilters(!showFilters)}
                        color={showFilters ? 'primary' : 'default'}
                    >
                        <FilterIcon />
                    </IconButton>
                </Tooltip>
            </Box>

            {/* Filters */}
            {showFilters && (
                <Box sx={{ mb: 3, p: 2, bgcolor: 'grey.50', borderRadius: 1 }}>
                    <Grid container spacing={2}>
                        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                            <FormControl fullWidth size="small">
                                <InputLabel>Item Type</InputLabel>
                                <Select
                                    value={filters.type}
                                    label="Item Type"
                                    onChange={(e) => setFilters({ ...filters, type: e.target.value })}
                                >
                                    {ITEM_TYPES.map((type) => (
                                        <MenuItem key={type.value} value={type.value}>
                                            {type.label}
                                        </MenuItem>
                                    ))}
                                </Select>
                            </FormControl>
                        </Grid>
                        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                            <FormControl fullWidth size="small">
                                <InputLabel>Availability</InputLabel>
                                <Select
                                    value={filters.available ? 'available' : ''}
                                    label="Availability"
                                    onChange={(e) =>
                                        setFilters({ ...filters, available: e.target.value === 'available' })
                                    }
                                >
                                    <MenuItem value="">All</MenuItem>
                                    <MenuItem value="available">Available Only</MenuItem>
                                </Select>
                            </FormControl>
                        </Grid>
                    </Grid>
                </Box>
            )}

            {/* Results */}
            {isLoading ? (
                <Grid container spacing={2}>
                    {Array.from({ length: 6 }).map((_, i) => (
                        <Grid size={{ xs: 12, sm: 6, md: 4, lg: 3 }} key={i}>
                            <Skeleton variant="rectangular" height={200} />
                        </Grid>
                    ))}
                </Grid>
            ) : data?.items?.length > 0 ? (
                <>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                        Found {data.total} results
                    </Typography>
                    <Grid container spacing={2}>
                        {data.items.map((item: LibraryItem) => {
                            const availability = getAvailabilityStatus(item);
                            return (
                                <Grid size={{ xs: 12, sm: 6, md: 4, lg: 3 }} key={item.id}>
                                    <Card
                                        sx={{
                                            height: '100%',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            cursor: onItemSelect ? 'pointer' : 'default',
                                            '&:hover': onItemSelect ? { boxShadow: 4 } : {},
                                        }}
                                        onClick={() => onItemSelect?.(item)}
                                    >
                                        {item.cover_image_url ? (
                                            <CardMedia
                                                component="img"
                                                height="140"
                                                image={item.cover_image_url}
                                                alt={item.title}
                                                sx={{ objectFit: 'contain', bgcolor: 'grey.100' }}
                                            />
                                        ) : (
                                            <Box
                                                sx={{
                                                    height: 140,
                                                    bgcolor: 'grey.200',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                }}
                                            >
                                                <Typography variant="body2" color="text.secondary">
                                                    No Image
                                                </Typography>
                                            </Box>
                                        )}
                                        <CardContent sx={{ flexGrow: 1 }}>
                                            <Typography variant="h6" noWrap sx={{ fontSize: '1rem' }}>
                                                {item.title}
                                            </Typography>
                                            {item.subtitle && (
                                                <Typography variant="body2" color="text.secondary" noWrap>
                                                    {item.subtitle}
                                                </Typography>
                                            )}
                                            <Typography variant="body2" color="text.secondary">
                                                {item.authors?.join(', ') || 'Unknown Author'}
                                            </Typography>
                                            <Box sx={{ mt: 1, display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                                                <Chip
                                                    label={getTypeLabel(item.item_type)}
                                                    size="small"
                                                    variant="outlined"
                                                />
                                                <Chip
                                                    icon={availability.icon}
                                                    label={availability.text}
                                                    size="small"
                                                    color={availability.color}
                                                    variant="outlined"
                                                />
                                            </Box>
                                            <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
                                                Call #: {item.call_number}
                                            </Typography>
                                        </CardContent>
                                        {showHoldButton && item.available_copies === 0 && (
                                            <Box sx={{ p: 1 }}>
                                                <Button
                                                    fullWidth
                                                    size="small"
                                                    variant="outlined"
                                                    startIcon={<HoldIcon />}
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        navigate(`/library/holds/place?item=${item.id}`);
                                                    }}
                                                >
                                                    Place Hold
                                                </Button>
                                            </Box>
                                        )}
                                    </Card>
                                </Grid>
                            );
                        })}
                    </Grid>

                    {/* Pagination */}
                    {data.total_pages > 1 && (
                        <Box sx={{ mt: 3, display: 'flex', justifyContent: 'center' }}>
                            <Pagination
                                count={data.total_pages}
                                page={page}
                                onChange={(_, value) => setPage(value)}
                                color="primary"
                            />
                        </Box>
                    )}
                </>
            ) : searchQuery.length > 2 ? (
                <Box sx={{ textAlign: 'center', py: 4 }}>
                    <Typography variant="h6" color="text.secondary">
                        No items found
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                        Try adjusting your search terms
                    </Typography>
                </Box>
            ) : (
                <Box sx={{ textAlign: 'center', py: 4 }}>
                    <Typography variant="h6" color="text.secondary">
                        Enter a search term to find library items
                    </Typography>
                </Box>
            )}
        </Box>
    );
};

export default CatalogSearch;
