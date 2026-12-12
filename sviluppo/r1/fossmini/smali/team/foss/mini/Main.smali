.class public Lteam/foss/mini/Main;
.super Landroid/app/Activity;
.source "Main.java"

# FOSS mini: apre https://foss.team in una WebView; il sito si riconosce dal nome del browser ("FOSSmini")
# e mostra le schermate piccole. Il tasto Indietro torna alla schermata di prima.

.field private w:Landroid/webkit/WebView;

.method public constructor <init>()V
    .registers 1
    invoke-direct {p0}, Landroid/app/Activity;-><init>()V
    return-void
.end method

.method protected onCreate(Landroid/os/Bundle;)V
    .registers 7

    invoke-super {p0, p1}, Landroid/app/Activity;->onCreate(Landroid/os/Bundle;)V

    new-instance v0, Landroid/webkit/WebView;
    invoke-direct {v0, p0}, Landroid/webkit/WebView;-><init>(Landroid/content/Context;)V
    iput-object v0, p0, Lteam/foss/mini/Main;->w:Landroid/webkit/WebView;

    const v1, -0xf2e6da
    invoke-virtual {v0, v1}, Landroid/webkit/WebView;->setBackgroundColor(I)V

    invoke-virtual {v0}, Landroid/webkit/WebView;->getSettings()Landroid/webkit/WebSettings;
    move-result-object v1

    const/4 v2, 0x1
    invoke-virtual {v1, v2}, Landroid/webkit/WebSettings;->setJavaScriptEnabled(Z)V
    invoke-virtual {v1, v2}, Landroid/webkit/WebSettings;->setDomStorageEnabled(Z)V
    invoke-virtual {v1, v2}, Landroid/webkit/WebSettings;->setUseWideViewPort(Z)V
    invoke-virtual {v1, v2}, Landroid/webkit/WebSettings;->setLoadWithOverviewMode(Z)V

    const/4 v3, 0x0
    invoke-virtual {v1, v3}, Landroid/webkit/WebSettings;->setMediaPlaybackRequiresUserGesture(Z)V
    invoke-virtual {v1, v3}, Landroid/webkit/WebSettings;->setSupportZoom(Z)V

    const/16 v3, 0x64
    invoke-virtual {v1, v3}, Landroid/webkit/WebSettings;->setTextZoom(I)V

    invoke-virtual {v1}, Landroid/webkit/WebSettings;->getUserAgentString()Ljava/lang/String;
    move-result-object v3
    const-string v4, " FOSSmini/1"
    invoke-virtual {v3, v4}, Ljava/lang/String;->concat(Ljava/lang/String;)Ljava/lang/String;
    move-result-object v3
    invoke-virtual {v1, v3}, Landroid/webkit/WebSettings;->setUserAgentString(Ljava/lang/String;)V

    invoke-static {}, Landroid/webkit/CookieManager;->getInstance()Landroid/webkit/CookieManager;
    move-result-object v3
    invoke-virtual {v3, v2}, Landroid/webkit/CookieManager;->setAcceptCookie(Z)V

    new-instance v3, Lteam/foss/mini/Client;
    invoke-direct {v3, p0}, Lteam/foss/mini/Client;-><init>(Landroid/app/Activity;)V
    invoke-virtual {v0, v3}, Landroid/webkit/WebView;->setWebViewClient(Landroid/webkit/WebViewClient;)V

    new-instance v3, Landroid/webkit/WebChromeClient;
    invoke-direct {v3}, Landroid/webkit/WebChromeClient;-><init>()V
    invoke-virtual {v0, v3}, Landroid/webkit/WebView;->setWebChromeClient(Landroid/webkit/WebChromeClient;)V

    invoke-virtual {p0, v0}, Lteam/foss/mini/Main;->setContentView(Landroid/view/View;)V

    if-eqz p1, :nuovo
    invoke-virtual {v0, p1}, Landroid/webkit/WebView;->restoreState(Landroid/os/Bundle;)Landroid/webkit/WebBackForwardList;
    move-result-object v3
    if-nez v3, :fine

    :nuovo
    const-string v3, "https://foss.team/"
    invoke-virtual {v0, v3}, Landroid/webkit/WebView;->loadUrl(Ljava/lang/String;)V

    :fine
    return-void
.end method

.method protected onSaveInstanceState(Landroid/os/Bundle;)V
    .registers 3
    invoke-super {p0, p1}, Landroid/app/Activity;->onSaveInstanceState(Landroid/os/Bundle;)V
    iget-object v0, p0, Lteam/foss/mini/Main;->w:Landroid/webkit/WebView;
    if-eqz v0, :f
    invoke-virtual {v0, p1}, Landroid/webkit/WebView;->saveState(Landroid/os/Bundle;)Landroid/webkit/WebBackForwardList;
    :f
    return-void
.end method

.method protected onResume()V
    .registers 2
    invoke-super {p0}, Landroid/app/Activity;->onResume()V
    iget-object v0, p0, Lteam/foss/mini/Main;->w:Landroid/webkit/WebView;
    if-eqz v0, :f
    invoke-virtual {v0}, Landroid/webkit/WebView;->onResume()V
    :f
    return-void
.end method

.method protected onPause()V
    .registers 2
    iget-object v0, p0, Lteam/foss/mini/Main;->w:Landroid/webkit/WebView;
    if-eqz v0, :f
    invoke-virtual {v0}, Landroid/webkit/WebView;->onPause()V
    :f
    invoke-super {p0}, Landroid/app/Activity;->onPause()V
    return-void
.end method

.method public onBackPressed()V
    .registers 3
    iget-object v0, p0, Lteam/foss/mini/Main;->w:Landroid/webkit/WebView;
    if-eqz v0, :su
    invoke-virtual {v0}, Landroid/webkit/WebView;->canGoBack()Z
    move-result v1
    if-eqz v1, :su
    invoke-virtual {v0}, Landroid/webkit/WebView;->goBack()V
    return-void
    :su
    invoke-super {p0}, Landroid/app/Activity;->onBackPressed()V
    return-void
.end method
