function krOpenDonateModal() {
  document.getElementById("kr-donate-modal").classList.add("show");

  // 需要延迟一下，避免动画被优化掉
  setTimeout(() => {
    document.getElementById("kr-donate-modal").classList.add("active");
  }, 1);

  // 自动显示第一个平台的二维码
  const firstBtn = document.querySelector(
    ".kr-donate-platform-button[onclick]",
  );
  if (firstBtn) {
    firstBtn.click();
  }
}

function krCloseDonateModal() {
  document.getElementById("kr-donate-modal").classList.remove("active");

  // 给动画留时间
  setTimeout(() => {
    document.getElementById("kr-donate-modal").classList.remove("show");
  }, 300);
}

function krDonateModalShowPlatformQR(text, color, btnElement) {
  const container = document.getElementById("kr-donate-qr");

  // 更新选中状态
  document.querySelectorAll(".kr-donate-platform-button").forEach((btn) => {
    btn.classList.remove("active");
  });
  if (btnElement) {
    btnElement.classList.add("active");
  }

  // 更新二维码框边框颜色
  container.style.borderColor = color;

  // 清空上一个二维码避免冲突
  container.innerHTML = "";

  // 建立高阶质感的新二维码
  const qrCode = new QRCodeStyling({
    width: 160,
    height: 160,
    data: text,
    dotsOptions: {
      color: color, // 跟随平台品牌色
      type: "rounded",
    },
    backgroundOptions: {
      color: "transparent",
    },
    imageOptions: {
      crossOrigin: "anonymous",
      margin: 1,
    },
  });

  qrCode.append(container);
}

// Append to window object
window.krOpenDonateModal = krOpenDonateModal;
window.krCloseDonateModal = krCloseDonateModal;
window.krDonateModalShowPlatformQR = krDonateModalShowPlatformQR;
