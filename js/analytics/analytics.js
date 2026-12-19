const ACTIVE_STATUSES = new Set(["new", "scheduled", "in-progress"]);

const daysBetween = (start, end) => Math.max(0, Math.floor((end - start) / 86400000));

export const calculateOperationalAnalytics = (appData, periodJobs, now = new Date()) => {
  const activeJobs = appData.jobs.filter((job) => ACTIVE_STATUSES.has(job.status));
  const unassignedJobs = periodJobs.filter((job) => !job.technicianId && ACTIVE_STATUSES.has(job.status));
  const agedJobs = activeJobs.filter((job) => {
    if (!job.createdAt) return false;
    const createdAt = new Date(job.createdAt);
    return !Number.isNaN(createdAt.getTime()) && daysBetween(createdAt, now) >= 3;
  });

  const customerCounts = periodJobs.reduce((counts, job) => {
    if (job.customerId) counts.set(job.customerId, (counts.get(job.customerId) || 0) + 1);
    return counts;
  }, new Map());
  const repeatCustomers = [...customerCounts.values()].filter((count) => count > 1).length;

  const technicianPerformance = appData.technicians.map((technician) => {
    const assignedJobs = periodJobs.filter((job) => job.technicianId === technician.id);
    const completedJobs = assignedJobs.filter((job) => job.status === "completed").length;
    const activeAssignments = assignedJobs.filter((job) => ACTIVE_STATUSES.has(job.status)).length;
    const eligibleJobs = assignedJobs.filter((job) => job.status !== "cancelled").length;

    return {
      technicianId: technician.id,
      name: technician.name,
      assignedJobs: assignedJobs.length,
      completedJobs,
      activeAssignments,
      completionRate: eligibleJobs ? Math.round((completedJobs / eligibleJobs) * 100) : 0
    };
  }).sort((first, second) => second.activeAssignments - first.activeAssignments || second.completedJobs - first.completedJobs);

  const invoiceIds = new Set((appData.invoices || []).map((invoice) => invoice.id));
  const payments = (appData.payments || []).filter((payment) => invoiceIds.has(payment.invoiceId));
  const totalCollected = payments.reduce((sum, payment) => sum + payment.amount, 0);
  const totalInvoiced = (appData.invoices || []).reduce((sum, invoice) => sum + invoice.total, 0);
  const totalOutstanding = Math.max(0, totalInvoiced - totalCollected);

  return {
    activeBacklog: activeJobs.length,
    unassignedJobs: unassignedJobs.length,
    jobsAgedThreeDays: agedJobs.length,
    repeatCustomers,
    technicianPerformance,
    totalInvoiced,
    totalCollected,
    totalOutstanding
  };
};
