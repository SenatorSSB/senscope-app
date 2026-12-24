import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import type {ComponentProps} from 'react';
import {afterEach,expect,it,vi} from 'vitest';
import {ProfileGlyphWorkspace} from './ProfileGlyphWorkspace';

afterEach(cleanup);

function workspace(overrides={},draft={}) {
  const set={profiles:[],defaults:{}};
  const state={
    action:'',draft:{changes:[],connected:true,set,...draft},...overrides,
  };
  const local={};
  const subscribe=()=>()=>{};
  const installed={subscribe,getSnapshot:()=>state,attach:vi.fn(),download:vi.fn(),reviewPending:vi.fn(),upload:vi.fn(),forgetPending:vi.fn()};
  const props={
    active:true,onOpenCandidate:vi.fn(),onChooseProfile:vi.fn(),session:{subscribe,getSnapshot:()=>local},tools:{installed},
  } as unknown as ComponentProps<typeof ProfileGlyphWorkspace>;
  render(<ProfileGlyphWorkspace {...props}/>);
  return installed;
}

it('waits for the player to choose a download and offers no automatic writes',()=>{
  const device=workspace({}, {connected:false});
  expect(device.download).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Download from Glyph'));
  expect(device.download).toHaveBeenCalledOnce();
  expect(screen.queryByText('Upload to Glyph')).toBeNull();
  expect(device.upload).not.toHaveBeenCalled();
});

it('blocks upload when every slot is empty',()=>{
  workspace({}, {changes:[{label:'Delete last profile'}]});
  expect(screen.getByText('Add at least one profile before uploading.')).toBeTruthy();
  expect(screen.getByText('Upload to Glyph').hasAttribute('disabled')).toBe(true);
});

it('requires explicit review of a retained set and confirmation to discard it',()=>{
  const device=workspace({pending:{set:{profiles:[{}]}}});
  expect(screen.queryByText('Upload again')).toBeNull();
  fireEvent.click(screen.getByText('Review retained set'));
  expect(device.reviewPending).toHaveBeenCalledOnce();
  expect(device.upload).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Forget upload…'));
  expect(device.forgetPending).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Remove retained copy'));
  expect(device.forgetPending).toHaveBeenCalledOnce();
});
