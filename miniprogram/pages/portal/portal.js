// miniprogram/pages/portal/portal.js
Page({
  // 跳转到输入账号密码的登录页
  navToLogin() {
    wx.navigateTo({
      url: '/pages/login/login'
    });
  }
});