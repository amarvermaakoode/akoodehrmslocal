export default function Loading() {
    return (
        <div className="flex items-center justify-center min-h-screen bg-[#F4F5F7]">
            <div className="flex flex-col items-center gap-4">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[var(--color-primary)]"></div>
                <p className="text-sm text-[#64748B] font-medium">Loading dashboard...</p>
            </div>
        </div>
    );
}
