import {fireEvent, render, screen, within} from "@testing-library/react";
import {describe,expect,it} from "vitest";
import {RecordView} from "./InspectionViews";

describe("Inspection panels",()=>{
  it("finds values past the first page without changing the exact source",()=>{
    const text=JSON.stringify({slots:Array.from({length:35},(_,i)=>({label:"Asset "+i}))},null,2);
    const {rerender}=render(<RecordView text={text} label="Snapshot"/>);
    const panel=within(screen.getByRole("group",{name:"Snapshot"}));
    expect(panel.getAllByRole("row")).toHaveLength(13);
    fireEvent.click(panel.getByText("Next"));
    expect(panel.getByText("slots[12].label")).toBeTruthy();
    fireEvent.change(panel.getByRole("searchbox"),{target:{value:"asset 33"}});
    expect(panel.getAllByRole("row")).toHaveLength(2);
    expect(panel.getByText("slots[33].label")).toBeTruthy();
    fireEvent.click(panel.getByText("Exact JSON"));
    expect(document.querySelector("pre")?.textContent).toBe(text);
    fireEvent.click(panel.getByText("Fields"));
    expect(panel.getByText("slots[33].label")).toBeTruthy();
    rerender(<RecordView text='{"size":21}' label="Snapshot"/>);
    expect(panel.getByText("size")).toBeTruthy();
    expect(panel.queryByRole("searchbox")).toBeNull();
  });

  it("lets a raw-file reader inspect fields and return to the exact original",()=>{
    const text='  { "name" : "Original" }\n';
    render(<RecordView text={text} sourceField={{name:"Captured source"}}/>);
    const original = () => screen.getByRole("textbox",{name:"Captured source"}) as HTMLTextAreaElement;
    expect(original().value).toBe(text);
    fireEvent.click(screen.getByText("Fields"));
    expect(screen.getByText('"Original"')).toBeTruthy();
    fireEvent.click(screen.getByText("Exact JSON"));
    fireEvent.click(screen.getByText("Select all text"));
    expect(original().value).toBe(text);
    expect(original().selectionEnd).toBe(text.length);
  });
});
