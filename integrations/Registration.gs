// Run setup once in the organiser's Google Apps Script account.
// Only the owner should have edit access to the script and form.
const columns = ["Registration reference", "College", "Contact phone", "Event choices", "Participants by event", "Unique participants", "Fee estimate (INR)", "Payment status"];

function setup() {
  const config = PropertiesService.getScriptProperties();
  if (config.getProperty("FORM_ID")) return;
  const form = FormApp.create("AnalytixFest 2K27 · Registration", false);
  form.setDescription("Registration records from the festival website. A response does not confirm payment.");
  columns.forEach((label, i) => {
    const item = i === 4 ? form.addParagraphTextItem() : form.addTextItem();
    item.setTitle(label).setRequired(true);
  });
  config.setProperties({FORM_ID:form.getId(), FORM_SECRET:Utilities.getUuid()+Utilities.getUuid()});
  console.log(form.getEditUrl());
}

function doPost(e) {
  const reply = data => ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
  const config = PropertiesService.getScriptProperties();
  const lock = LockService.getScriptLock();
  try {
    const {secret, values} = JSON.parse(e.postData.contents);
    if (!secret || secret !== config.getProperty("FORM_SECRET") ||
        !Array.isArray(values) || values.length !== columns.length ||
        !/^AF27-[A-F0-9]{24}$/.test(values[0])) return reply({ok:false});
    lock.waitLock(10000);
    const form = FormApp.openById(config.getProperty("FORM_ID"));
    const items = form.getItems();
    if (items.length !== columns.length || items.some((item,i)=>item.getTitle() !== columns[i])) return reply({ok:false});
    // A retry after a lost network response must return the original reference.
    const key = items[0].asTextItem();
    const existing = form.getResponses().some(row => row.getResponseForItem(key)?.getResponse() === values[0]);
    if (!existing) {
      const response = form.createResponse();
      items.forEach((item,i) => {
        const question = i === 4 ? item.asParagraphTextItem() : item.asTextItem();
        response.withItemResponse(question.createResponse(values[i]));
      });
      if (!response.submit().getId()) return reply({ok:false});
    }
    return reply({ok:true,reference:values[0]});
  } catch {
    return reply({ok:false});
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}
