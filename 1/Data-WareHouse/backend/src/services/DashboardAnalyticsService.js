const { connectDB } = require('../config/dbConfig');

class DashboardAnalyticsService {
    static pct(part, total) {
        if (!total) return 0;
        return Math.round((part / total) * 1000) / 10;
    }

    static analyzeInventoryByCategory(data) {
        if (!data.length) return 'Chưa có dữ liệu tồn kho theo danh mục.';
        const total = data.reduce((s, r) => s + Number(r.totalQty || 0), 0);
        const top = data[0];
        const topShare = this.pct(Number(top.totalQty), total);
        const imbalance = topShare > 50;
        let text = `Danh mục "${top.category || 'Khác'}" chiếm ${topShare}% tổng tồn kho (${Number(top.totalQty).toLocaleString()} đơn vị). `;
        if (imbalance) {
            text += 'Cảnh báo: tồn kho tập trung quá mức vào một danh mục — nên cân bằng phân bổ để giảm rủi ro ứ đọng.';
        } else {
            text += 'Phân bổ tồn kho tương đối cân bằng giữa các danh mục.';
        }
        return text;
    }

    static analyzeTopCategories(data) {
        if (!data.length) return 'Chưa có dữ liệu bán hàng theo danh mục.';
        const total = data.reduce((s, r) => s + Number(r.totalSold || 0), 0);
        const top3 = data.slice(0, 3);
        const top3Sum = top3.reduce((s, r) => s + Number(r.totalSold || 0), 0);
        const top3Share = this.pct(top3Sum, total);
        const leader = top3[0];
        let text = `Top 3 danh mục bán chạy chiếm ${top3Share}% doanh số lượng. `;
        text += `"${leader.category || 'Khác'}" dẫn đầu với ${Number(leader.totalSold).toLocaleString()} đơn vị đã xuất. `;
        if (top3Share >= 80) {
            text += 'Theo quy luật Pareto (80/20): doanh số tập trung mạnh — nên ưu tiên duy trì tồn kho cho các danh mục này.';
        } else {
            text += 'Doanh số phân tán đa dạng — chiến lược tồn kho nên linh hoạt theo từng nhóm.';
        }
        return text;
    }

    static analyzeTopProducts(data) {
        if (!data.length) return 'Chưa có dữ liệu bán hàng theo sản phẩm.';
        const total = data.reduce((s, r) => s + Number(r.totalSold || 0), 0);
        const top = data[0];
        const topShare = this.pct(Number(top.totalSold), total);
        let text = `Sản phẩm "${top.name}" (${top.sku}) bán chạy nhất với ${Number(top.totalSold).toLocaleString()} đơn vị, chiếm ${topShare}% trong top. `;
        const slow = data.filter((r) => Number(r.totalSold) < total / data.length / 2);
        if (slow.length > 0) {
            text += `Có ${slow.length} SKU trong nhóm xuất thấp — cân nhắc khuyến mãi hoặc giảm nhập hàng.`;
        } else {
            text += 'Các SKU trong top đều có lượng xuất ổn định.';
        }
        return text;
    }

    static analyzeInventoryAging(data) {
        if (!data.length) return 'Chưa có dữ liệu tuổi tồn kho.';
        const over90 = data.filter((r) => Number(r.daysInStock) >= 90);
        const over180 = data.filter((r) => Number(r.daysInStock) >= 180);
        const oldest = data[0];
        let text = `Sản phẩm lưu kho lâu nhất: "${oldest.name}" — ${Number(oldest.daysInStock)} ngày (${Number(oldest.qty).toLocaleString()} đơn vị). `;
        if (over180.length > 0) {
            text += `Cảnh báo nghiêm trọng: ${over180.length} SKU tồn trên 180 ngày — cần xử lý giảm giá hoặc chuyển kho.`;
        } else if (over90.length > 0) {
            text += `Chú ý: ${over90.length} SKU tồn trên 90 ngày — theo dõi sát để tránh hàng ế.`;
        } else {
            text += 'Tuổi tồn kho trong ngưỡng an toàn — luân chuyển hàng hóa tốt.';
        }
        return text;
    }

    static analyzeTopCustomers(data) {
        if (!data.length) return 'Chưa có dữ liệu khách hàng/đơn hàng bán.';
        const total = data.reduce((s, r) => s + Number(r.totalQty || 0), 0);
        const top = data[0];
        const topShare = this.pct(Number(top.totalQty), total);
        let text = `"${top.customer}" mua nhiều nhất với ${Number(top.totalQty).toLocaleString()} sản phẩm (${top.orderCount || 1} đơn), chiếm ${topShare}% tổng lượng bán. `;
        if (topShare > 40) {
            text += 'Rủi ro phụ thuộc khách hàng lớn — nên mở rộng cơ sở khách hàng mới.';
        } else {
            text += 'Cơ cấu khách hàng phân tán tốt — giảm rủi ro tập trung.';
        }
        return text;
    }

    static analyzeQuarterlyGrowth(data) {
        if (!data.length) return 'Chưa có dữ liệu tăng trưởng theo quý.';
        if (data.length === 1) {
            const q = data[0];
            return `Quý ${q.quarter}/${q.year} ghi nhận ${Number(q.total).toLocaleString()} đơn vị xuất kho. Cần thêm dữ liệu các quý trước để đánh giá xu hướng.`;
        }
        const latest = data[data.length - 1];
        const prev = data[data.length - 2];
        const growth = prev.total
            ? Math.round(((latest.total - prev.total) / prev.total) * 1000) / 10
            : 0;
        let text = `Quý ${latest.quarter}/${latest.year}: ${Number(latest.total).toLocaleString()} đơn vị xuất kho. `;
        if (growth > 10) {
            text += `Tăng trưởng ${growth}% so với quý trước — xu hướng tích cực, cần chuẩn bị bổ sung tồn kho.`;
        } else if (growth < -10) {
            text += `Giảm ${Math.abs(growth)}% so với quý trước — cần rà soát nguyên nhân (thiếu hàng, mùa vụ, cạnh tranh).`;
        } else {
            text += `Biến động ${growth >= 0 ? '+' : ''}${growth}% so với quý trước — ổn định, duy trì chiến lược hiện tại.`;
        }
        return text;
    }

    static async getAllCharts() {
        const pool = await connectDB();

        const [byCategory, topCategories, topProducts, aging, topCustomers, quarterly] = await Promise.all([
            pool.request().query(`
                SELECT ISNULL(c.name, N'Chưa phân loại') as category,
                       SUM(i.quantity) as totalQty
                FROM Inventories i
                JOIN Products p ON p.id = i.product_id
                LEFT JOIN Categories c ON c.id = p.category_id
                WHERE i.quantity > 0
                GROUP BY c.name
                ORDER BY totalQty DESC
            `),
            pool.request().query(`
                SELECT TOP 10 ISNULL(c.name, N'Chưa phân loại') as category,
                       SUM(ABS(sl.quantity_changed)) as totalSold
                FROM StockLogs sl
                JOIN Products p ON p.id = sl.product_id
                LEFT JOIN Categories c ON c.id = p.category_id
                WHERE sl.action_type = 'OUT'
                GROUP BY c.name
                ORDER BY totalSold DESC
            `),
            pool.request().query(`
                SELECT TOP 10 p.sku, p.name,
                       SUM(ABS(sl.quantity_changed)) as totalSold
                FROM StockLogs sl
                JOIN Products p ON p.id = sl.product_id
                WHERE sl.action_type = 'OUT'
                GROUP BY p.sku, p.name
                ORDER BY totalSold DESC
            `),
            pool.request().query(`
                SELECT TOP 15 p.sku, p.name,
                       SUM(i.quantity) as qty,
                       DATEDIFF(day, MIN(i.last_updated), GETDATE()) as daysInStock
                FROM Inventories i
                JOIN Products p ON p.id = i.product_id
                WHERE i.quantity > 0
                GROUP BY p.sku, p.name
                ORDER BY daysInStock DESC
            `),
            pool.request().query(`
                SELECT TOP 10
                    ISNULL(c.name, ISNULL(o.customer_name, o.order_code)) as customer,
                    COUNT(DISTINCT o.id) as orderCount,
                    SUM(ol.quantity) as totalQty
                FROM Orders o
                JOIN OrderLines ol ON ol.order_id = o.id
                LEFT JOIN Customers c ON c.id = o.customer_id
                WHERE o.type IN ('WHOLESALE', 'RETAIL', 'ECOMMERCE', 'SALE')
                GROUP BY ISNULL(c.name, ISNULL(o.customer_name, o.order_code))
                ORDER BY totalQty DESC
            `),
            pool.request().query(`
                SELECT YEAR(sl.created_at) as year,
                       DATEPART(quarter, sl.created_at) as quarter,
                       SUM(ABS(sl.quantity_changed)) as total
                FROM StockLogs sl
                WHERE sl.action_type = 'OUT'
                GROUP BY YEAR(sl.created_at), DATEPART(quarter, sl.created_at)
                ORDER BY year ASC, quarter ASC
            `),
        ]);

        const inventoryByCategory = byCategory.recordset.map((r) => ({
            category: r.category,
            totalQty: Number(r.totalQty) || 0,
        }));
        const bestSellingCategories = topCategories.recordset.map((r) => ({
            category: r.category,
            totalSold: Number(r.totalSold) || 0,
        }));
        const bestSellingProducts = topProducts.recordset.map((r) => ({
            sku: r.sku,
            name: r.name,
            totalSold: Number(r.totalSold) || 0,
        }));
        const inventoryAging = aging.recordset.map((r) => ({
            sku: r.sku,
            name: r.name,
            qty: Number(r.qty) || 0,
            daysInStock: Number(r.daysInStock) || 0,
        }));
        const topCustomersData = topCustomers.recordset.map((r) => ({
            customer: r.customer,
            orderCount: Number(r.orderCount) || 0,
            totalQty: Number(r.totalQty) || 0,
        }));
        const quarterlyGrowth = quarterly.recordset.map((r) => ({
            label: `Q${r.quarter}/${r.year}`,
            year: Number(r.year),
            quarter: Number(r.quarter),
            total: Number(r.total) || 0,
        }));

        return {
            inventoryByCategory: {
                title: 'Số lượng hàng trong kho theo danh mục',
                type: 'pie',
                data: inventoryByCategory,
                analysis: this.analyzeInventoryByCategory(inventoryByCategory),
            },
            bestSellingCategories: {
                title: 'Danh mục bán chạy nhất',
                type: 'bar',
                data: bestSellingCategories,
                analysis: this.analyzeTopCategories(bestSellingCategories),
            },
            bestSellingProducts: {
                title: 'Hàng bán chạy nhất',
                type: 'bar',
                data: bestSellingProducts,
                analysis: this.analyzeTopProducts(bestSellingProducts),
            },
            inventoryAging: {
                title: 'Hàng tồn kho (tuổi lưu kho)',
                type: 'bar',
                data: inventoryAging,
                analysis: this.analyzeInventoryAging(inventoryAging),
            },
            topCustomers: {
                title: 'Khách hàng mua nhiều nhất',
                type: 'bar',
                data: topCustomersData,
                analysis: this.analyzeTopCustomers(topCustomersData),
            },
            quarterlyGrowth: {
                title: 'Tăng trưởng theo quý',
                type: 'line',
                data: quarterlyGrowth,
                analysis: this.analyzeQuarterlyGrowth(quarterlyGrowth),
            },
        };
    }
}

module.exports = DashboardAnalyticsService;
