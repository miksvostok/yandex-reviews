import chromium from "chrome-aws-lambda";
import puppeteer from "puppeteer-core";

export default async function handler(req, res) {
  try {
    const browser = await puppeteer.launch({
      args: chromium.args,
      executablePath: await chromium.executablePath,
      headless: chromium.headless,
    });

    const page = await browser.newPage();

    await page.goto(
      "https://yandex.ru/profile/90444210208/reviews/",
      { waitUntil: "networkidle2", timeout: 0 }
    );

    await page.waitForSelector(".business-review-view");

    const reviews = await page.evaluate(() => {
      const items = [];

      document.querySelectorAll(".business-review-view").forEach(el => {
        items.push({
          author: el.querySelector(".business-review-view__author")?.innerText || "",
          text: el.querySelector(".business-review-view__body-text")?.innerText || "",
          date: el.querySelector(".business-review-view__date")?.innerText || "",
          rating: el.querySelector(".business-rating-badge-view__rating-text")?.innerText || "5"
        });
      });

      return items.slice(0, 6);
    });

    await browser.close();

    res.setHeader("Access-Control-Allow-Origin", "*");
    res.status(200).json(reviews);

  } catch (e) {
    res.status(500).json({ error: "Ошибка загрузки" });
  }
}