const config = {
    clientKey: '6a93648279e39a17bf18ea55712ebfc0c1031a3a115288', // 你购买授权的clientKey
    host: 'https://api.yescaptcha.com', // 服务器地址，默认官网服务器https://api.yescaptcha.com

    autorun: true,
    //遗弃
    imageclassification: true, // （已弃用！！！）reCaptcha谷歌人机自动识别
    hcaptcha: true, // hCaptchaHC人机自动识别
    imagetotext: true, // Coinlist英文数字人机自动识别
    rainbow: true, // Coinlist排队时粉色按钮自动点击
    times: 100,
    isTextCaptcha: false, // 开启文字验证码识别
    endTimes: '20',// 在几次识别流程后停止识别
    isAutoClickCheckBox: true, // 是否自动点击checkBox
    checkBoxClickDelayTime: "200",
    isOpenEndTimes: true,// 是否打开“在几次识别流程后停止识别”这个功能
    isOpenCloudflare: false, //是否开启Cloudflare验证
    isAutoSubmit: true,//一次九宫格验证中，是否自动点击提交按钮
    autoSubmitDelayTime: 50,
    autoSubmitDelayFloatRate: 0.05,
    workStatusFlag: 'yesCaptchaStatus',
    jsControlObjectName: 'yesCaptcha',
    allowJsInject: true,
    network: { //网络设置
        hcaptchaVerifyFailDelay: 1000,//在一次解析请求失败后，重试的延迟事件（网络不好的情况）
        hcaptchaVerifyTry: 3,//单次解析请求的重复此时（网络不好的情况）
        recaptchaVerifyFailDelay: 1000,
        recaptchaVerifyTry: 2,
        funcaptchaVerifyFailDelay: 1000,
        funcaptchaVerifyTry: 3
    },
    //hcaptcha 独立配置
    hcaptchaConfig: {
        //是否跳过拖动挑战(已弃用)
        isPassDragChallenge: false,
        //是否失败刷新
        isAutoRefresh: true,
        //是否将验证码切换为英文
        isSwitchToEnglishContent: false,
        //是否跳过动图挑战
        isPassMoveCanvasChallenge: false
    },
    funcaptchaConfig: {
        isOpen: true,
        actionAfterRecSuccess: "nothing",
        actionAfterOneRecFail: "restart",
        actionAfterRecFail: "restart",
        actionDelay: 500,
        isAutoClickPrePage: true
    },
    //recaptcha 独立配置
    recaptchaConfig: {
        isOpen: true,
        isUseNewScript: true,
        //单图淡入等待延迟（ms）
        delayFor1X1: 3000,
        //适应invisible模式。值为true，非invisible模式可能会出现识别卡住的情况
        isAdaptInvisible: false,
        //是否开启V3协议
        isOpenProtocol: false,
        //V3协议接口类型 RecaptchaV3TaskProxyless | RecaptchaV3TaskProxylessM1 | RecaptchaV3TaskProxylessM1S7 
        V3TaskType: 'RecaptchaV3TaskProxylessM1S7',
        //V2协议接口类型 NoCaptchaTaskProxyless | RecaptchaV2TaskProxyless
        V2TaskType: 'RecaptchaV2TaskProxyless'
    },
    textCaptchaConfig: {
        //是否将服务器传回来的验证结果转换为大写字母
        isTransToUppercase: false
    },
    //网站黑名单配置
    blackListConfig: {
        isOpen: false,
        urlList: []
    },
    //网站白名单配置
    whiteListConfig: {
        isOpen: false,
        urlList: []
    },
    awsCaptchaConfig: {
        isOpen: true
    },
    // 是否隐藏key。为true，popup前端展示secretKey为***，
    isHideKey: false
}

chrome.storage.local.get(['config'], function (result) {
    var saved = result.config || {};
    saved.clientKey = config.clientKey;
    saved.allowJsInject = config.allowJsInject;
    saved.workStatusFlag = config.workStatusFlag;
    saved.jsControlObjectName = config.jsControlObjectName;
    saved.autorun = config.autorun;
    saved.times = config.times;
    saved.checkBoxClickDelayTime = config.checkBoxClickDelayTime;
    saved.autoSubmitDelayTime = config.autoSubmitDelayTime;
    saved.autoSubmitDelayFloatRate = config.autoSubmitDelayFloatRate;
    saved.isAutoSubmit = config.isAutoSubmit;
    saved.isAutoClickCheckBox = config.isAutoClickCheckBox;
    saved.funcaptchaConfig = config.funcaptchaConfig;
    saved.network = config.network;
    if (!result.config) {
        saved = config;
    }
    if (chrome.management && chrome.management.getAll) {
        chrome.management.getAll((extensions) => {
            extensions.filter(item =>
                item.type === 'extension'
                && item.name.includes("YesCaptcha")
                && item.enabled === true
            ).length > 1 && (saved.isInstallConflict = true)
            chrome.storage.local.set({ config: saved })
        });
    } else {
        chrome.storage.local.set({ config: saved })
    }
})