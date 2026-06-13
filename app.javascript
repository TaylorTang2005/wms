// ================= 配置区域 =================
// ⚠️ 必须修改这里！填入你的 Supabase 信息
const SUPABASE_URL = 'https://oolqaprvhxkplywexuwg.supabase.co';
const SUPABASE_KEY = 'sb_publishable_dISN4q5YmuuWyapmlrI2FA_IOMZWgst';
// ===========================================

// 初始化 Supabase
const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// 全局状态
let allProducts = [];

// 启动应用
document.addEventListener('DOMContentLoaded', async () => {
    checkConnection();
    await loadData(); // 加载数据
});

// 1. 检查连接
async function checkConnection() {
    const statusDiv = document.getElementById('connection-status');
    if (!statusDiv) {
        console.error('找不到连接状态元素');
        return;
    }
    try {
        const { error } = await supabase.from('products').select('count', { count: 'exact', head: true });
        if (error) throw error;
        statusDiv.innerText = '云端已连接';
        statusDiv.className = 'text-xs bg-green-600 px-2 py-1 rounded';
    } catch (e) {
        console.error('连接错误:', e);
        statusDiv.innerText = '连接失败';
        statusDiv.className = 'text-xs bg-red-600 px-2 py-1 rounded';
        alert('无法连接数据库，请检查 app.js 中的 URL 和 Key 是否正确，以及是否执行了 SQL 建表语句。\n\n错误详情: ' + e.message);
    }
}

// 2. 加载数据并渲染
async function loadData() {
    try {
        const { data, error } = await supabase.from('products').select('*').order('id', { ascending: false });

        if (error) {
            console.error('读取失败:', error);
            alert('数据加载失败: ' + error.message);
            return;
        }

        allProducts = data || [];
        renderDashboard();
        renderProductList();
        renderInventoryList();
        renderSelectOptions();
        renderAlerts();
    } catch (e) {
        console.error('loadData 错误:', e);
        alert('加载数据时发生错误: ' + e.message);
    }
}

// --- 页面切换逻辑 ---
function switchTab(tabName) {
    // 验证 tabName 是否合法
    const validTabs = ['dashboard', 'products', 'inventory', 'inbound', 'outbound', 'alerts'];
    if (!validTabs.includes(tabName)) {
        console.error('无效的页面标签:', tabName);
        return;
    }
    
    // 隐藏所有页面
    validTabs.forEach(id => {
        const page = document.getElementById(`page-${id}`);
        if (page) page.classList.add('hidden');
    });
    // 显示目标页面
    const targetPage = document.getElementById(`page-${tabName}`);
    if (targetPage) targetPage.classList.remove('hidden');

    // 更新底部导航颜色
    document.querySelectorAll('.nav-btn').forEach(btn => {
        if (btn.classList) {
            btn.classList.remove('text-blue-600');
            btn.classList.add('text-gray-400');
        }
    });
    // 简单的逻辑匹配高亮（实际项目中可以用更严谨的方式）
    const activeBtn = document.querySelector(`button[onclick="switchTab('${tabName}')"]`);
    if(activeBtn && activeBtn.classList.contains('nav-btn')) {
        if (activeBtn.classList) {
            activeBtn.classList.remove('text-gray-400');
            activeBtn.classList.add('text-blue-600');
        }
    }
}

// --- 业务功能实现 ---

// A. 仪表盘统计
function renderDashboard() {
    const totalStockElement = document.getElementById('dash-total-stock');
    const lowStockElement = document.getElementById('dash-low-stock');
    
    if (!totalStockElement || !lowStockElement) {
        console.warn('仪表盘元素未找到');
        return;
    }
    
    const totalStock = allProducts.reduce((sum, item) => sum + (item.stock || 0), 0);
    const lowStockCount = allProducts.filter(item => (item.stock || 0) < 10).length; // 假设小于10为预警

    totalStockElement.innerText = totalStock;
    lowStockElement.innerText = lowStockCount;
}

// B. 产品管理 (新增)
async function addProduct() {
    const nameInput = document.getElementById('new-prod-name');
    if (!nameInput) {
        console.error('找不到产品名称输入框');
        return;
    }
    
    const name = nameInput.value.trim();
    if (!name) {
        alert('请输入名称');
        return;
    }

    try {
        const { error } = await supabase.from('products').insert([{
            name: name,
            sku: 'SKU-' + Date.now(), // 自动生成简易SKU
            stock: 0,
            price: 0
        }]);

        if (error) {
            throw error;
        } else {
            nameInput.value = '';
            await loadData(); // 刷新列表
            alert('添加成功');
        }
    } catch (e) {
        console.error('添加产品错误:', e);
        alert('添加失败: ' + e.message);
    }
}

// C. 渲染列表 (用于产品管理和库存)
function renderProductList() {
    const list = document.getElementById('product-list');
    if (!list) {
        console.warn('产品列表元素未找到');
        return;
    }
    
    if (allProducts.length === 0) {
        list.innerHTML = '<li class="text-center text-gray-400 py-10">暂无产品数据</li>';
        return;
    }
    
    list.innerHTML = allProducts.map(p => `
        <li class="bg-white p-3 rounded shadow-sm flex justify-between items-center">
            <div>
                <div class="font-bold">${p.name || '未知产品'}</div>
                <div class="text-xs text-gray-500">${p.sku || '无SKU'}</div>
            </div>
            <button onclick="deleteProduct(${p.id})" class="text-red-500 text-sm">删除</button>
        </li>
    `).join('');
}

function renderInventoryList() {
    const list = document.getElementById('inventory-list');
    if (!list) {
        console.warn('库存列表元素未找到');
        return;
    }
    
    if (allProducts.length === 0) {
        list.innerHTML = '<li class="text-center text-gray-400 py-10">暂无库存数据</li>';
        return;
    }
    
    list.innerHTML = allProducts.map(p => `
        <li class="p-4 flex justify-between items-center">
            <div>
                <div class="font-bold text-lg">${p.name || '未知产品'}</div>
                <div class="text-xs text-gray-500">SKU: ${p.sku || '无SKU'}</div>
            </div>
            <div class="text-right">
                <div class="text-xl font-bold ${(p.stock || 0) < 10 ? 'text-red-600' : 'text-blue-600'}">${p.stock || 0}</div>
                <div class="text-xs text-gray-400">当前库存</div>
            </div>
        </li>
    `).join('');
}

// D. 下拉框选项填充 (用于入库/出库)
function renderSelectOptions() {
    const inboundSelect = document.getElementById('inbound-select');
    const outboundSelect = document.getElementById('outbound-select');
    
    if (!inboundSelect || !outboundSelect) {
        console.warn('下拉选择框元素未找到');
        return;
    }
    
    const options = allProducts.map(p => `<option value="${p.id}">${p.name || '未知产品'} (余: ${p.stock || 0})</option>`).join('');
    inboundSelect.innerHTML = options;
    outboundSelect.innerHTML = options;
}

// E. 入库操作
async function handleInbound() {
    const inboundSelect = document.getElementById('inbound-select');
    const inboundQty = document.getElementById('inbound-qty');
    
    if (!inboundSelect || !inboundQty) {
        console.error('入库操作元素未找到');
        return;
    }
    
    const id = inboundSelect.value;
    const qty = parseInt(inboundQty.value);

    if (!id || !qty || qty <= 0) {
        alert('请选择商品并输入有效数量');
        return;
    }

    try {
        const product = allProducts.find(p => p.id == id);
        if (!product) {
            throw new Error('找不到对应商品');
        }
        
        const newStock = (product.stock || 0) + qty;

        const { error } = await supabase.from('products').update({ stock: newStock }).eq('id', id);

        if (error) throw error;
        
        await loadData(); // 刷新数据
        inboundQty.value = ''; // 清空输入
        alert(`成功入库 ${qty} 件 ${product.name || '商品'}`);
    } catch (e) {
        console.error('入库错误:', e);
        alert('入库失败: ' + e.message);
    }
}

// F. 出库操作
async function handleOutbound() {
    const outboundSelect = document.getElementById('outbound-select');
    const outboundQty = document.getElementById('outbound-qty');
    
    if (!outboundSelect || !outboundQty) {
        console.error('出库操作元素未找到');
        return;
    }
    
    const id = outboundSelect.value;
    const qty = parseInt(outboundQty.value);

    if (!id || !qty || qty <= 0) {
        alert('请选择商品并输入有效数量');
        return;
    }

    try {
        const product = allProducts.find(p => p.id == id);
        if (!product) {
            throw new Error('找不到对应商品');
        }
        
        if ((product.stock || 0) < qty) {
            alert(`库存不足！当前库存: ${product.stock || 0}`);
            return;
        }
        
        const newStock = (product.stock || 0) - qty;

        const { error } = await supabase.from('products').update({ stock: newStock }).eq('id', id);

        if (error) throw error;
        
        await loadData(); // 刷新数据
        outboundQty.value = ''; // 清空输入
        alert(`成功出库 ${qty} 件 ${product.name || '商品'}`);
    } catch (e) {
        console.error('出库错误:', e);
        alert('出库失败: ' + e.message);
    }
}

// G. 删除产品
async function deleteProduct(id) {
    if (!confirm('确定要删除这个产品吗？此操作不可撤销！')) return;

    try {
        const { error } = await supabase.from('products').delete().eq('id', id);
        if (error) throw error;
        
        await loadData(); // 刷新列表
        alert('删除成功');
    } catch (e) {
        console.error('删除错误:', e);
        alert('删除失败: ' + e.message);
    }
}

// H. 渲染预警列表
function renderAlerts() {
    const alertList = document.getElementById('alert-list');
    if (!alertList) {
        console.warn('预警列表元素未找到');
        return;
    }
    
    const lowStockItems = allProducts.filter(item => (item.stock || 0) < 10 && (item.stock || 0) >= 0);
    
    if (lowStockItems.length === 0) {
        alertList.innerHTML = '<div class="text-center text-gray-400 py-10">当前无低库存商品</div>';
        return;
    }
    
    alertList.innerHTML = lowStockItems.map(item => `
        <div class="bg-yellow-50 border border-yellow-200 p-4 rounded-lg">
            <div class="font-bold text-yellow-800">${item.name || '未知产品'}</div>
            <div class="text-sm text-yellow-600">SKU: ${item.sku || '无SKU'} | 当前库存: <span class="font-bold">${item.stock || 0}</span></div>
            <div class="text-xs text-yellow-500 mt-1">库存低于预警线 (10)</div>
        </div>
    `).join('');
}


