import type { Copy } from './language';

export const scenarioCatalog: { id: `SC${string}`; title: Copy; metric: string; target: number }[] = [
  { id:'SC01',title:['Tăng doanh thu 15%','Grow revenue by 15%'],metric:'revenueGrowthPercent',target:15 },
  { id:'SC02',title:['Giảm 10% chi phí','Reduce operating costs by 10%'],metric:'expenseReductionPercent',target:10 },
  { id:'SC03',title:['Khủng hoảng danh tiếng','Reputation crisis'],metric:'satisfaction',target:4.5 },
  { id:'SC04',title:['Nhân sự cao điểm','Peak staffing'],metric:'waitMinutes',target:9 },
  { id:'SC05',title:['Hội nghị doanh nghiệp','Corporate conference'],metric:'participants',target:200 },
  { id:'SC06',title:['Tổ chức tiệc cưới','Hotel wedding'],metric:'eventSatisfaction',target:4.5 },
  { id:'SC07',title:['Xử lý quá số phòng','Overbooking recovery'],metric:'unresolvedBookings',target:0 },
  { id:'SC08',title:['Giảm biến động nhân sự','Reduce turnover'],metric:'employeeSatisfaction',target:85 },
  { id:'SC09',title:['Lợi nhuận ẩm thực và Rooftop','F&B and Rooftop profitability'],metric:'outletMarginPercent',target:15 },
  { id:'SC10',title:['Đầu tư resort','Resort investment review'],metric:'requiredReturnPercent',target:12 },
  { id:'SC11',title:['So sánh ba cơ sở','Compare three properties'],metric:'properties',target:3 },
  { id:'SC12',title:['Giữ chân khách VIP','VIP retention'],metric:'retentionPercent',target:85 },
];
