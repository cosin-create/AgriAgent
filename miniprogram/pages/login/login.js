// pages/login/login.js
// miniprogram/pages/login/login.js
Page({
  data: {
    focusField: '', // 控制边框高亮
    isAgree: false  // 协议勾选状态
  },

  onFocus(e) {
    this.setData({ focusField: e.currentTarget.dataset.field });
  },

  onBlur() {
    this.setData({ focusField: '' });
  },

  toggleAgree(e) {
    this.setData({
      isAgree: e.detail.value.length > 0
    });
  },

  handleLogin() {
    // 强制协议勾选校验
    if (!this.data.isAgree) {
      wx.showToast({
        title: '请先阅读并同意协议',
        icon: 'none'
      });
      return;
    }

    wx.showLoading({ title: '安全连接中' });
    
    // 模拟无数据库情况下的直接跳转
    setTimeout(() => {
      wx.hideLoading();
      // 这里将跳转到你的主页，假设你的主页路径配置在 app.json 中为 pages/index/index 且是 tabBar 页面
      wx.switchTab({ 
        url: '/pages/index/index',
        fail: () => {
          // 如果 index 不是 tabbar 页面，则使用 redirectTo
          wx.redirectTo({ url: '/pages/index/index' });
        }
      });
    }, 800);
  }
});