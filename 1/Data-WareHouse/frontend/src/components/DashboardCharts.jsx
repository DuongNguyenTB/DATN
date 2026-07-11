import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#ec4899', '#84cc16'];

function ChartCard({ title, analysis, children }) {
  return (
    <div className="card">
      <h3 className="font-semibold text-gray-800 mb-1">{title}</h3>
      <div className="h-72">{children}</div>
      <div className="mt-4 p-3 bg-indigo-50 border border-indigo-100 rounded-lg">
        <p className="text-xs font-semibold text-indigo-700 mb-1">📊 Phân tích tự động</p>
        <p className="text-sm text-indigo-900 leading-relaxed">{analysis}</p>
      </div>
    </div>
  );
}

export default function DashboardCharts({ charts, loading }) {
  if (loading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="card animate-pulse h-96" />
        ))}
      </div>
    );
  }

  if (!charts) return null;

  const {
    inventoryByCategory,
    bestSellingCategories,
    bestSellingProducts,
    inventoryAging,
    topCustomers,
    quarterlyGrowth,
  } = charts;

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold text-gray-800">📈 Biểu đồ phân tích kho hàng</h2>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. Tồn kho theo danh mục */}
        <ChartCard title={inventoryByCategory.title} analysis={inventoryByCategory.analysis}>
          {inventoryByCategory.data.length === 0 ? (
            <p className="text-gray-400 text-center pt-24">Chưa có dữ liệu</p>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={inventoryByCategory.data}
                  dataKey="totalQty"
                  nameKey="category"
                  cx="50%"
                  cy="50%"
                  outerRadius={90}
                  label={({ category, percent }) => `${category} (${(percent * 100).toFixed(0)}%)`}
                >
                  {inventoryByCategory.data.map((_, idx) => (
                    <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => [v.toLocaleString(), 'Số lượng']} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        {/* 2. Danh mục bán chạy */}
        <ChartCard title={bestSellingCategories.title} analysis={bestSellingCategories.analysis}>
          {bestSellingCategories.data.length === 0 ? (
            <p className="text-gray-400 text-center pt-24">Chưa có dữ liệu</p>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={bestSellingCategories.data} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" />
                <YAxis type="category" dataKey="category" width={120} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v) => [v.toLocaleString(), 'Đã bán']} />
                <Bar dataKey="totalSold" fill="#10b981" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        {/* 3. Sản phẩm bán chạy */}
        <ChartCard title={bestSellingProducts.title} analysis={bestSellingProducts.analysis}>
          {bestSellingProducts.data.length === 0 ? (
            <p className="text-gray-400 text-center pt-24">Chưa có dữ liệu</p>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={bestSellingProducts.data} margin={{ bottom: 60 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="sku" angle={-35} textAnchor="end" height={70} tick={{ fontSize: 10 }} />
                <YAxis />
                <Tooltip
                  formatter={(v) => [v.toLocaleString(), 'Đã bán']}
                  labelFormatter={(_, payload) => payload?.[0]?.payload?.name || ''}
                />
                <Bar dataKey="totalSold" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        {/* 4. Tuổi tồn kho */}
        <ChartCard title={inventoryAging.title} analysis={inventoryAging.analysis}>
          {inventoryAging.data.length === 0 ? (
            <p className="text-gray-400 text-center pt-24">Chưa có dữ liệu</p>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={inventoryAging.data} margin={{ bottom: 60 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="sku" angle={-35} textAnchor="end" height={70} tick={{ fontSize: 10 }} />
                <YAxis label={{ value: 'Ngày', angle: -90, position: 'insideLeft', fontSize: 11 }} />
                <Tooltip
                  formatter={(v, name) => {
                    if (name === 'daysInStock') return [`${v} ngày`, 'Tuổi tồn'];
                    return [v.toLocaleString(), 'Số lượng'];
                  }}
                  labelFormatter={(_, payload) => payload?.[0]?.payload?.name || ''}
                />
                <Bar dataKey="daysInStock" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        {/* 5. Khách hàng mua nhiều */}
        <ChartCard title={topCustomers.title} analysis={topCustomers.analysis}>
          {topCustomers.data.length === 0 ? (
            <p className="text-gray-400 text-center pt-24">Chưa có dữ liệu đơn bán hàng</p>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topCustomers.data} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" />
                <YAxis type="category" dataKey="customer" width={120} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v) => [v.toLocaleString(), 'Sản phẩm mua']} />
                <Bar dataKey="totalQty" fill="#8b5cf6" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        {/* 6. Tăng trưởng theo quý */}
        <ChartCard title={quarterlyGrowth.title} analysis={quarterlyGrowth.analysis}>
          {quarterlyGrowth.data.length === 0 ? (
            <p className="text-gray-400 text-center pt-24">Chưa có dữ liệu xuất kho theo quý</p>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={quarterlyGrowth.data}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="label" />
                <YAxis />
                <Tooltip formatter={(v) => [v.toLocaleString(), 'Lượng xuất']} />
                <Legend />
                <Line type="monotone" dataKey="total" name="Lượng xuất kho" stroke="#ef4444" strokeWidth={2} dot={{ r: 5 }} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </div>
    </div>
  );
}
